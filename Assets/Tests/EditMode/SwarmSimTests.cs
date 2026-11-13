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
    }
}
