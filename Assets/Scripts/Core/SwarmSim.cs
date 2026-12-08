using System;
using System.Collections.Generic;
using static SwarmWar.Core.Geometry;

namespace SwarmWar.Core
{
    /// <summary>
    /// All the game logic of a single level. Independent of Unity, so it is covered by plain unit tests.
    /// </summary>
    public partial class SwarmSim
    {
        public const int Player = 1;
        public const int MaxHiveLevel = 3;
        private const float ShotLifetime = 0.25f;     // how many seconds a guard's shot stays visible
        private const float SpawnJitter = 4f;

        public readonly LevelData Level;
        public readonly Balance Balance;
        public readonly List<Node> Nodes = new List<Node>();
        public readonly List<Unit> Units = new List<Unit>();
        public readonly List<Shot> Shots = new List<Shot>();
        public readonly float[] Honey = new float[4];
        public float Time;
        public bool IsOver, IsWon;
        public int Stars;
        public event Action<SimEvent> EventHappened;
        /// <summary>A bee died in flight. Arguments: the bee itself and whether a guard shot it down (otherwise it collided with an enemy bee).</summary>
        public event Action<Unit, bool> BeeKilled;
        /// <summary>An enemy bee hit a node. Argument: the node index.</summary>
        public event Action<int> NodeHit;

        private readonly Random random;

        public SwarmSim(LevelData level, Balance balance, int seed = 1)
        {
            Level = level;
            Balance = balance;
            random = new Random(seed);

            foreach (var nodeData in level.nodes)
            {
                var node = new Node
                {
                    Kind = nodeData.kind,
                    X = nodeData.x,
                    Y = nodeData.y,
                    Owner = nodeData.owner,
                    Count = nodeData.count,
                    Level = Math.Max(1, nodeData.level),
                    Gain = nodeData.gain
                };
                if (node.IsFlower)
                {
                    node.Owner = -1;
                    node.Stock = level.stock > 0 ? level.stock * nodeData.gain : float.PositiveInfinity;
                    node.InitialStock = node.Stock;
                }
                Nodes.Add(node);
            }
        }

        public int Capacity(Node node)
        {
            return Balance.capBase + Balance.capPerLevel * node.Level;
        }

        public int UpgradeCost(Node node)
        {
            int index = node.Level - 1;
            return index < Balance.upgradeCost.Length ? Balance.upgradeCost[index] : int.MaxValue;
        }

        public bool IsClumped(Node node)
        {
            int arrivalsInWindow = 0;
            foreach (float arrivalTime in node.RecentArrivals)
                if (arrivalTime > Time - Balance.clumpWindow) arrivalsInWindow++;
            return arrivalsInWindow >= Balance.clumpArrivals;
        }

        public WeatherData CurrentWeather()
        {
            foreach (var weather in Level.weather)
                if (Time >= weather.start && Time < weather.start + weather.duration) return weather;
            return null;
        }

        /// <summary>
        /// Whether a route can be laid between the nodes: rocks must not cross it, and no other node may stand in
        /// the way: a hive, a guard tower or a flower bed that still has honey (a faded flower bed does not block).
        /// </summary>
        public bool IsReachable(Node from, Node to)
        {
            foreach (var rock in Level.rocks)
                if (SegmentsIntersect(from.X, from.Y, to.X, to.Y, rock.x1, rock.y1, rock.x2, rock.y2)) return false;
            foreach (var node in Nodes)
            {
                if (node == from || node == to || node.IsDepletedFlower) continue;
                if (DistanceToSegment(node.X, node.Y, from.X, from.Y, to.X, to.Y) < Balance.nodeBlockRadius) return false;
            }
            return true;
        }

        /// <summary>Creates a route, or cancels it if it already exists.</summary>
        public ActionResult ToggleRoute(int fromIndex, int toIndex)
        {
            if (fromIndex == toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= Nodes.Count || toIndex >= Nodes.Count)
                return ActionResult.Invalid;

            Node from = Nodes[fromIndex], to = Nodes[toIndex];
            if (!from.IsHive || from.Owner <= 0) return ActionResult.Invalid;

            int existing = from.Links.FindIndex(link => link.Target == toIndex);
            if (existing >= 0)
            {
                from.Links.RemoveAt(existing);
                return ActionResult.Removed;
            }
            if (!IsReachable(from, to)) return ActionResult.Blocked;
            if (to.IsDepletedFlower) return ActionResult.FlowerDepleted;

            if (from.Links.Count >= from.Level) return ActionResult.MaxRoutesReached;

            from.Links.Add(new Link { Target = toIndex });
            return ActionResult.Ok;
        }

        public ActionResult Upgrade(int nodeIndex)
        {
            if (nodeIndex < 0 || nodeIndex >= Nodes.Count) return ActionResult.Invalid;
            Node node = Nodes[nodeIndex];
            if (!node.IsHive || node.Owner <= 0) return ActionResult.Invalid;
            if (node.Level >= MaxHiveLevel) return ActionResult.MaxLevel;

            int cost = UpgradeCost(node);
            if (Honey[node.Owner] < cost) return ActionResult.NotEnoughHoney;
            Honey[node.Owner] -= cost;
            node.Level++;
            return ActionResult.Ok;
        }

        public void Update(float deltaTime)
        {
            if (IsOver) return;
            if (IsRemote)
            {
                Follow(deltaTime);
                return;
            }
            Time += deltaTime;

            UpdateShots(deltaTime);
            WeatherData weather = CurrentWeather();
            bool isRaining = weather != null && weather.type == "rain";

            for (int nodeIndex = 0; nodeIndex < Nodes.Count; nodeIndex++)
            {
                Node node = Nodes[nodeIndex];
                if (node.IsHive && node.Owner > 0) UpdateHive(node, nodeIndex, isRaining, deltaTime);
                else if (node.IsGuard) UpdateGuard(node, deltaTime);
            }

            MoveUnits(weather, deltaTime);
            ResolveCollisions();
            Units.RemoveAll(unit => unit.Dead);
            UpdateAi(deltaTime);
            CheckGameOver();
        }

        private void UpdateShots(float deltaTime)
        {
            for (int i = Shots.Count - 1; i >= 0; i--)
            {
                Shots[i].TimeLeft -= deltaTime;
                if (Shots[i].TimeLeft <= 0) Shots.RemoveAt(i);
            }
        }

        private void UpdateHive(Node hive, int hiveIndex, bool isRaining, float deltaTime)
        {
            float growth = Balance.growthPerLevel * hive.Level;
            if (hive.Owner != Player)
            {
                AiData ai = FindAi(hive.Owner);
                if (ai != null) growth *= ai.grow;
            }
            if (hive.Count < Capacity(hive)) hive.Count = Math.Min(Capacity(hive), hive.Count + growth * deltaTime);

            if (!isRaining)
            {
                foreach (var link in hive.Links) link.EmitCooldown -= deltaTime;

                // When bees are scarce, they go to the route that has waited the longest. Otherwise the first route
                // in the list would take every new bee and the rest would stay empty.
                while (hive.Count >= 2)
                {
                    Link next = null;
                    foreach (var link in hive.Links)
                    {
                        if (link.EmitCooldown > 0 || Nodes[link.Target].IsDepletedFlower) continue;
                        if (next == null || link.EmitCooldown < next.EmitCooldown) next = link;
                    }
                    if (next == null) break;

                    hive.Count--;
                    next.EmitCooldown = Nodes[next.Target].IsFlower ? Balance.flowerEmitInterval : Balance.hiveEmitInterval;
                    Units.Add(new Unit
                    {
                        X = hive.X + RandomJitter(),
                        Y = hive.Y + RandomJitter(),
                        Owner = hive.Owner,
                        Source = hiveIndex,
                        Target = next.Target
                    });
                }
            }
            hive.Links.RemoveAll(link => Nodes[link.Target].IsDepletedFlower);
        }

        private float RandomJitter()
        {
            return (float)random.NextDouble() * SpawnJitter * 2 - SpawnJitter;
        }

        private void UpdateGuard(Node guard, float deltaTime)
        {
            guard.ShootCooldown -= deltaTime;
            if (guard.ShootCooldown > 0) return;

            Unit closest = null;
            float closestDistance = Balance.guardRange;
            foreach (var unit in Units)
            {
                if (unit.Dead || unit.Owner == guard.Owner) continue;
                float distance = Distance(unit.X, unit.Y, guard.X, guard.Y);
                if (distance < closestDistance)
                {
                    closestDistance = distance;
                    closest = unit;
                }
            }
            if (closest == null) return;

            closest.Dead = true;
            BeeKilled?.Invoke(closest, true);
            guard.ShootCooldown = Balance.guardInterval;
            Shots.Add(new Shot { FromX = guard.X, FromY = guard.Y, ToX = closest.X, ToY = closest.Y, TimeLeft = ShotLifetime, Owner = guard.Owner });
        }

        private void MoveUnits(WeatherData weather, float deltaTime)
        {
            bool isWindy = weather != null && weather.type == "wind";
            // Bees returning from a flower bed are appended to the end of the list and start moving only on the next frame.
            int unitCount = Units.Count;
            for (int i = 0; i < unitCount; i++)
            {
                Unit unit = Units[i];
                if (unit.Dead) continue;

                Node target = Nodes[unit.Target];
                if (Fly(unit, target, isWindy ? weather : null, deltaTime)) Arrive(unit, target);
            }
        }

        /// <summary>Moves a bee towards its target for one step. Returns true when it has arrived.</summary>
        private bool Fly(Unit unit, Node target, WeatherData wind, float deltaTime)
        {
            float distance = Distance(unit.X, unit.Y, target.X, target.Y);
            float speed = Balance.unitSpeed;
            if (wind != null && distance > 1)
            {
                float directionX = (target.X - unit.X) / distance, directionY = (target.Y - unit.Y) / distance;
                speed *= 1 + Balance.windFactor * (directionX * wind.windX + directionY * wind.windY);
            }
            foreach (var web in Level.webs)
            {
                if (Distance(unit.X, unit.Y, web.x, web.y) < web.radius)
                {
                    speed *= Balance.webSlow;
                    break;
                }
            }

            float step = Math.Min(distance, speed * deltaTime);
            if (distance > 0)
            {
                unit.X += (target.X - unit.X) / distance * step;
                unit.Y += (target.Y - unit.Y) / distance * step;
            }
            return distance - step < Balance.arriveRadius;
        }

        /// <summary>Enemy bees that meet in flight both die.</summary>
        private void ResolveCollisions()
        {
            for (int i = 0; i < Units.Count; i++)
            {
                Unit unit = Units[i];
                if (unit.Dead) continue;
                for (int j = i + 1; j < Units.Count; j++)
                {
                    Unit other = Units[j];
                    if (other.Dead || other.Owner == unit.Owner) continue;
                    if (Math.Abs(unit.X - other.X) < Balance.collideRadius && Math.Abs(unit.Y - other.Y) < Balance.collideRadius)
                    {
                        unit.Dead = other.Dead = true;
                        BeeKilled?.Invoke(unit, false);
                        BeeKilled?.Invoke(other, false);
                        break;
                    }
                }
            }
        }

        private void CheckGameOver()
        {
            bool playerAlive = Nodes.Exists(node => node.Owner == Player && node.IsHive) || Units.Exists(unit => unit.Owner == Player);
            bool enemyAlive = Nodes.Exists(node => node.Owner > Player) || Units.Exists(unit => unit.Owner > Player);
            if (!playerAlive)
            {
                IsOver = true;
                IsWon = false;
            }
            else if (!enemyAlive)
            {
                IsOver = true;
                IsWon = true;
                Stars = Time <= Level.par ? 3 : Time <= Level.par * 1.5f ? 2 : 1;
            }
        }

        private void Arrive(Unit unit, Node node)
        {
            unit.Dead = true;

            if (node.IsFlower)
            {
                int nectar = (int)Math.Min(node.Gain, node.Stock);
                node.Stock -= nectar;
                if (nectar > 0 && node.Stock <= 0) EventHappened?.Invoke(SimEvent.FlowerDepleted);
                // The bee turns around and carries the honey back to its hive.
                Units.Add(new Unit { X = node.X, Y = node.Y, Owner = unit.Owner, Source = unit.Source, Target = unit.Source, Carry = nectar });
                return;
            }

            if (node.Owner == unit.Owner)
            {
                node.Count++;
                Honey[unit.Owner] += unit.Carry;
                return;
            }

            node.RecentArrivals.RemoveAll(arrivalTime => arrivalTime <= Time - Balance.clumpWindow);
            node.RecentArrivals.Add(Time);
            NodeHit?.Invoke(unit.Target);
            node.Count -= node.RecentArrivals.Count >= Balance.clumpArrivals ? Balance.clumpDamage : 1f;
            if (node.Count >= 0) return;

            if (unit.Owner == Player) EventHappened?.Invoke(node.IsGuard ? SimEvent.GuardCaptured : SimEvent.HiveCaptured);
            else if (node.Owner == Player) EventHappened?.Invoke(SimEvent.HiveLost);

            node.Owner = unit.Owner;
            node.Count = 1;
            node.Links.Clear();
            node.RecentArrivals.Clear();
        }
    }
}
