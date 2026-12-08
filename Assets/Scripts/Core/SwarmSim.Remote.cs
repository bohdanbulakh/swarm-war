using System;

namespace SwarmWar.Core
{
    /// <summary>The state of an online battle as the server sent it (server/src/sim/snapshot.ts).</summary>
    [Serializable]
    public class Snapshot
    {
        public float time;
        public float[] honey = Array.Empty<float>();            // by side: [0, side 1, side 2]
        public SnapshotNode[] nodes = Array.Empty<SnapshotNode>();
        public float[] units = Array.Empty<float>();            // x, y, owner, source, target, carry for each bee
    }

    [Serializable]
    public class SnapshotNode
    {
        public int o;                                       // owner
        public float c;                                     // bee count
        public int l;                                       // level
        public int[] r = Array.Empty<int>();                // route targets
        public float s;                                     // nectar stock, -1 for an endless flower bed
    }

    // An online battle: the server decides it (server/src/sim/swarm-sim.ts, a port of these rules), the game only shows it.
    // Between the server's snapshots (10 a second) the bees keep flying and the hives keep growing here, so the
    // picture stays smooth; each snapshot then puts everything where the server has it.
    // The player is always side 1 (Player) here: when the server seats them on side 2, the sides swap and the map
    // is mirrored left to right, so everyone plays from the left (from the bottom on a phone).
    public partial class SwarmSim
    {
        private const float LayoutWidth = 960f;

        /// <summary>The battle is decided by the server: no AI, no arrivals, no end of the game here.</summary>
        public bool IsRemote { get; private set; }

        private int serverSide = Player;    // the side the server gave this player

        /// <summary>A copy of a two-player map, mirrored and with the sides swapped when the player is on side 2.</summary>
        public static LevelData ForSide(LevelData level, int side)
        {
            bool mirror = side != Player;
            float X(float x) => mirror ? LayoutWidth - x : x;
            int Owner(int owner) => mirror && owner > 0 ? 3 - owner : owner;

            var copy = new LevelData
            {
                name = level.name, nameEn = level.nameEn, season = level.season, hint = level.hint, hintEn = level.hintEn,
                par = level.par, stock = level.stock
            };
            copy.nodes = Array.ConvertAll(level.nodes, node => new NodeData
            {
                kind = node.kind, x = X(node.x), y = node.y, owner = Owner(node.owner), count = node.count, level = node.level, gain = node.gain
            });
            copy.rocks = Array.ConvertAll(level.rocks ?? Array.Empty<RockData>(), rock => new RockData { x1 = X(rock.x1), y1 = rock.y1, x2 = X(rock.x2), y2 = rock.y2 });
            copy.webs = Array.ConvertAll(level.webs ?? Array.Empty<WebData>(), web => new WebData { x = X(web.x), y = web.y, radius = web.radius });
            copy.weather = Array.ConvertAll(level.weather ?? Array.Empty<WeatherData>(), weather => new WeatherData
            {
                start = weather.start, duration = weather.duration, type = weather.type, windX = mirror ? -weather.windX : weather.windX, windY = weather.windY
            });
            return copy;
        }

        /// <summary>A battle shown from the server's snapshots. <paramref name="level"/> is the map as the server has it.</summary>
        public static SwarmSim Remote(LevelData level, Balance balance, int side)
        {
            var sim = new SwarmSim(ForSide(level, side), balance) { IsRemote = true, serverSide = side };
            return sim;
        }

        /// <summary>Puts every node and bee where the server has them; announces captured and lost hives.</summary>
        public void Apply(Snapshot snapshot)
        {
            bool mirror = serverSide != Player;
            int Owner(int owner) => mirror && owner > 0 ? 3 - owner : owner;

            Time = snapshot.time;
            if (snapshot.honey.Length > 2)
            {
                Honey[Player] = snapshot.honey[serverSide];
                Honey[3 - Player] = snapshot.honey[3 - serverSide];
            }

            for (int i = 0; i < Nodes.Count && i < snapshot.nodes.Length; i++)
            {
                Node node = Nodes[i];
                SnapshotNode state = snapshot.nodes[i];
                int owner = Owner(state.o);
                if (owner != node.Owner && !node.IsFlower)
                {
                    if (owner == Player) EventHappened?.Invoke(node.IsGuard ? SimEvent.GuardCaptured : SimEvent.HiveCaptured);
                    else if (node.Owner == Player) EventHappened?.Invoke(SimEvent.HiveLost);
                }
                else if (state.c < node.Count - 0.5f && owner == node.Owner) NodeHit?.Invoke(i);

                node.Owner = node.IsFlower ? -1 : owner;
                node.Count = state.c;
                node.Level = state.l;
                if (node.IsFlower)
                {
                    bool wasFull = node.Stock > 0;
                    node.Stock = state.s < 0 ? float.PositiveInfinity : state.s;
                    if (wasFull && node.Stock <= 0) EventHappened?.Invoke(SimEvent.FlowerDepleted);
                }
                node.Links.Clear();
                foreach (int target in state.r) node.Links.Add(new Link { Target = target });
            }

            // The bees are reused in place: there may be hundreds of them, ten times a second.
            int count = snapshot.units.Length / 6;
            while (Units.Count > count) Units.RemoveAt(Units.Count - 1);
            for (int i = 0; i < count; i++)
            {
                if (i == Units.Count) Units.Add(new Unit());
                Unit unit = Units[i];
                int at = i * 6;
                unit.X = mirror ? LayoutWidth - snapshot.units[at] : snapshot.units[at];
                unit.Y = snapshot.units[at + 1];
                unit.Owner = Owner((int)snapshot.units[at + 2]);
                unit.Source = (int)snapshot.units[at + 3];
                unit.Target = (int)snapshot.units[at + 4];
                unit.Carry = (int)snapshot.units[at + 5];
                unit.Dead = false;
            }
        }

        /// <summary>The server ended the battle.</summary>
        public void Finish(bool isWon)
        {
            IsOver = true;
            IsWon = isWon;
        }

        /// <summary>Carries on between snapshots: bees fly on (and vanish at their target), hives grow.</summary>
        private void Follow(float deltaTime)
        {
            Time += deltaTime;
            UpdateShots(deltaTime);
            WeatherData weather = CurrentWeather();
            foreach (var node in Nodes)
                if (node.IsHive && node.Owner > 0 && node.Count < Capacity(node))
                    node.Count = Math.Min(Capacity(node), node.Count + Balance.growthPerLevel * node.Level * deltaTime);

            WeatherData wind = weather != null && weather.type == "wind" ? weather : null;
            foreach (var unit in Units)
                if (!unit.Dead && Fly(unit, Nodes[unit.Target], wind, deltaTime)) unit.Dead = true;
            Units.RemoveAll(unit => unit.Dead);
        }
    }
}
