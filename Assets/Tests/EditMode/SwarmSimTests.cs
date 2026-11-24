using NUnit.Framework;
using SwarmWar.Core;

namespace SwarmWar.Tests
{
    public class SwarmSimTests
    {
        private static NodeData Hive(float x, int owner, float count, int level = 1)
        {
            return new NodeData { kind = "hive", x = x, y = 300, owner = owner, count = count, level = level };
        }

        private static SwarmSim CreateSim(params NodeData[] nodes)
        {
            return new SwarmSim(new LevelData { par = 60, nodes = nodes }, new Balance());
        }

        private static void Run(SwarmSim sim, float seconds)
        {
            for (float elapsed = 0; elapsed < seconds; elapsed += 0.05f) sim.Update(0.05f);
        }

        [Test]
        public void Route_CapturesWeakerNeutralHive()
        {
            var sim = CreateSim(Hive(100, 1, 20), Hive(300, 0, 5), Hive(900, 2, 10));
            Assert.AreEqual(ActionResult.Ok, sim.ToggleRoute(0, 1));
            Run(sim, 10);
            Assert.AreEqual(SwarmSim.Player, sim.Nodes[1].Owner);
        }

        [Test]
        public void Route_SecondToggleRemovesIt()
        {
            var sim = CreateSim(Hive(100, 1, 20), Hive(300, 0, 5));
            sim.ToggleRoute(0, 1);
            Assert.AreEqual(ActionResult.Removed, sim.ToggleRoute(0, 1));
            Assert.AreEqual(0, sim.Nodes[0].Links.Count);
        }

        [Test]
        public void Route_LevelOneHiveKeepsOnlyOneRoute()
        {
            var sim = CreateSim(Hive(100, 1, 20), Hive(300, 0, 5), new NodeData { kind = "hive", x = 300, y = 500, owner = 0, count = 5 });
            sim.ToggleRoute(0, 1);
            // A level-one hive holds one route: a second one cannot be laid until the first is cancelled.
            Assert.AreEqual(ActionResult.MaxRoutesReached, sim.ToggleRoute(0, 2));
            Assert.AreEqual(1, sim.Nodes[0].Links.Count);
            Assert.AreEqual(1, sim.Nodes[0].Links[0].Target);
        }

        [Test]
        public void Route_IsBlockedByNodeStandingInTheWay()
        {
            var sim = CreateSim(Hive(100, 1, 20), Hive(300, 0, 5), Hive(500, 0, 5), Hive(900, 2, 5));
            Assert.AreEqual(ActionResult.Blocked, sim.ToggleRoute(0, 2), "the hive at point 300 is in the way");
            Assert.AreEqual(ActionResult.Ok, sim.ToggleRoute(0, 1));
        }

        [Test]
        public void Route_FlowerBlocksOnlyWhileItHasNectar()
        {
            var flower = new NodeData { kind = "flower", x = 300, y = 300 };
            var sim = CreateSim(Hive(100, 1, 20), flower, Hive(500, 0, 5), Hive(900, 2, 5));
            Assert.AreEqual(ActionResult.Blocked, sim.ToggleRoute(0, 2));

            sim.Nodes[1].Stock = 0;
            Assert.AreEqual(ActionResult.Ok, sim.ToggleRoute(0, 2), "a faded flower bed does not block the route");
        }

        [Test]
        public void Route_IsBlockedByRock()
        {
            var level = new LevelData
            {
                nodes = new[] { Hive(100, 1, 20), Hive(300, 0, 5) },
                rocks = new[] { new RockData { x1 = 200, y1 = 100, x2 = 200, y2 = 500 } }
            };
            var sim = new SwarmSim(level, new Balance());
            Assert.AreEqual(ActionResult.Blocked, sim.ToggleRoute(0, 1));
        }

        [Test]
        public void Upgrade_NeedsHoneyAndSpendsIt()
        {
            var sim = CreateSim(Hive(100, 1, 20), Hive(900, 2, 10));
            Assert.AreEqual(ActionResult.NotEnoughHoney, sim.Upgrade(0));
            sim.Honey[SwarmSim.Player] = 35;
            Assert.AreEqual(ActionResult.Ok, sim.Upgrade(0));
            Assert.AreEqual(2, sim.Nodes[0].Level);
            Assert.AreEqual(5f, sim.Honey[SwarmSim.Player]);
        }

        [Test]
        public void Flower_RouteBringsHoney()
        {
            var level = new LevelData
            {
                nodes = new[] { Hive(100, 1, 20), new NodeData { kind = "flower", x = 250, y = 300, gain = 1 }, Hive(900, 2, 10) }
            };
            var sim = new SwarmSim(level, new Balance());
            sim.ToggleRoute(0, 1);
            Run(sim, 10);
            Assert.Greater(sim.Honey[SwarmSim.Player], 3f);
        }

        [Test]
        public void Route_AlmostEmptyHiveSharesBeesBetweenAllRoutes()
        {
            // The hive is almost empty and bees appear one at a time: they must fly along both routes in turn.
            var first = new NodeData { kind = "hive", x = 300, y = 200, owner = 0, count = 30 };
            var second = new NodeData { kind = "hive", x = 300, y = 400, owner = 0, count = 30 };
            var sim = CreateSim(Hive(100, 1, 2, 2), first, second, Hive(900, 2, 5));
            sim.ToggleRoute(0, 1);
            sim.ToggleRoute(0, 2);
            Run(sim, 20);

            float hitsOnFirst = 30 - sim.Nodes[1].Count, hitsOnSecond = 30 - sim.Nodes[2].Count;
            Assert.Greater(hitsOnFirst, 5f);
            Assert.Greater(hitsOnSecond, 5f);
            Assert.LessOrEqual(System.Math.Abs(hitsOnFirst - hitsOnSecond), 2f, "bees must be split evenly between the routes");
        }

        private static NodeData Guard(float x, int owner, float count)
        {
            // Slightly off the line of hives (y = 300): does not block the route but reaches it.
            return new NodeData { kind = "guard", x = x, y = 360, owner = owner, count = count };
        }

        /// <summary>Runs the simulation and counts how many times the guards fired.</summary>
        private static int RunCountingShots(SwarmSim sim, float seconds)
        {
            int shots = 0;
            Shot lastSeen = null;
            for (float elapsed = 0; elapsed < seconds; elapsed += 0.05f)
            {
                sim.Update(0.05f);
                foreach (var shot in sim.Shots)
                {
                    if (shot == lastSeen) continue;
                    lastSeen = shot;
                    shots++;
                }
            }
            return shots;
        }

        [Test]
        public void Guard_ShootsEnemyBeesFlyingPast()
        {
            // The player's route from 100 to 500 passes an enemy guard nest near point 300.
            var withGuard = CreateSim(Hive(100, 1, 20), Guard(300, 2, 10), Hive(500, 0, 30));
            var withoutGuard = CreateSim(Hive(100, 1, 20), Hive(500, 0, 30), Hive(900, 2, 5));   // a distant enemy so that the level does not end right away
            withGuard.ToggleRoute(0, 2);
            withoutGuard.ToggleRoute(0, 1);

            int killed = 0;
            withGuard.BeeKilled += (bee, byGuard) => killed++;
            int shots = RunCountingShots(withGuard, 8);
            Run(withoutGuard, 8);

            Assert.AreEqual(shots, killed, "an event must arrive for every bee shot down");

            Assert.Greater(shots, 3);
            Assert.Greater(withGuard.Nodes[2].Count, withoutGuard.Nodes[1].Count, "with a guard, fewer bees must reach the target");
        }

        [Test]
        public void Guard_DoesNotShootBeesOfItsOwner()
        {
            var sim = CreateSim(Hive(100, 1, 20), Guard(300, 1, 10), Hive(500, 0, 30), Hive(900, 2, 5));
            sim.ToggleRoute(0, 2);
            Assert.AreEqual(0, RunCountingShots(sim, 8));
        }

        [Test]
        public void Guard_CanBeCapturedAndThenDefendsNewOwner()
        {
            var sim = CreateSim(Hive(100, 1, 40, 3), Guard(300, 2, 5), Hive(900, 2, 10));
            sim.ToggleRoute(0, 1);
            Run(sim, 15);
            Assert.AreEqual(SwarmSim.Player, sim.Nodes[1].Owner);
        }

        /// <summary>How many seconds the first bee takes to fly from the hive at 100 to the hive at 500 with wind along the X axis.</summary>
        private static float FlightTimeInWind(float windX)
        {
            var level = new LevelData
            {
                par = 60,
                nodes = new[] { Hive(100, 1, 20), Hive(500, 0, 30), Hive(900, 2, 5) },
                weather = new[] { new WeatherData { start = 0, duration = 100, type = "wind", windX = windX } }
            };
            var sim = new SwarmSim(level, new Balance());
            sim.ToggleRoute(0, 1);
            while (sim.Nodes[1].Count >= 30 && sim.Time < 60) sim.Update(0.05f);
            return sim.Time;
        }

        [Test]
        public void Wind_SpeedsUpBeesFlyingDownwindAndSlowsThoseFlyingUpwind()
        {
            float calm = FlightTimeInWind(0), tailwind = FlightTimeInWind(1), headwind = FlightTimeInWind(-1);
            Assert.Less(tailwind, calm * 0.85f);
            Assert.Greater(headwind, calm * 1.3f);
        }

        [Test]
        public void Win_WhenLastEnemyHiveIsCaptured()
        {
            var sim = CreateSim(Hive(100, 1, 40, 3), Hive(300, 2, 3));
            sim.ToggleRoute(0, 1);
            Run(sim, 15);
            Assert.IsTrue(sim.IsOver);
            Assert.IsTrue(sim.IsWon);
            Assert.AreEqual(3, sim.Stars);
        }

        [Test]
        public void Lose_WhenPlayerHasNoHives()
        {
            var sim = CreateSim(Hive(100, 1, 2), Hive(300, 2, 40, 3));
            sim.ToggleRoute(1, 0);
            Run(sim, 15);
            Assert.IsTrue(sim.IsOver);
            Assert.IsFalse(sim.IsWon);
        }
    }
}
