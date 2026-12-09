using System.Collections.Generic;
using NUnit.Framework;
using SwarmWar.Core;

namespace SwarmWar.Tests
{
    /// <summary>
    /// An online battle as the game shows it: the server's snapshots (server/src/sim/snapshot.ts) applied to the local
    /// <see cref="SwarmSim"/>, mirrored and with the sides swapped for the player the server seats on side 2.
    /// </summary>
    public class RemoteTests
    {
        private static LevelData Map()
        {
            return new LevelData
            {
                name = "Дуель", nameEn = "Duel", par = 90,
                nodes = new[]
                {
                    new NodeData { kind = "hive", x = 100, y = 300, owner = 1, count = 10 },
                    new NodeData { kind = "hive", x = 860, y = 300, owner = 2, count = 10 },
                    new NodeData { kind = "flower", x = 480, y = 100, owner = 0, gain = 2 },
                    new NodeData { kind = "hive", x = 480, y = 500, owner = 0, count = 5 },
                },
                rocks = new[] { new RockData { x1 = 300, y1 = 200, x2 = 350, y2 = 250 } },
                webs = new[] { new WebData { x = 200, y = 400, radius = 30 } },
                weather = new[] { new WeatherData { type = "wind", start = 0, duration = 10, windX = 1, windY = 0.5f } },
            };
        }

        private static Snapshot State(params SnapshotNode[] nodes)
        {
            return new Snapshot { time = 1, honey = new float[] { 0, 0, 0 }, nodes = nodes, units = new float[0] };
        }

        private static SnapshotNode N(int owner, float count, params int[] routes)
        {
            return new SnapshotNode { o = owner, c = count, l = 1, r = routes, s = -1 }; // s only matters for flower beds: -1 is endless
        }

        [Test]
        public void ForSide_KeepsTheMapAsItIsForSideOne()
        {
            LevelData level = SwarmSim.ForSide(Map(), 1);
            Assert.AreEqual(100, level.nodes[0].x);
            Assert.AreEqual(1, level.nodes[0].owner);
            Assert.AreEqual(1, level.weather[0].windX);
        }

        [Test]
        public void ForSide_MirrorsTheMapAndSwapsTheSidesForSideTwo()
        {
            LevelData source = Map();
            LevelData level = SwarmSim.ForSide(source, 2);

            Assert.AreEqual(860, level.nodes[0].x);
            Assert.AreEqual(2, level.nodes[0].owner);
            Assert.AreEqual(100, level.nodes[1].x);
            Assert.AreEqual(1, level.nodes[1].owner, "the player always plays side 1 on their screen");
            Assert.AreEqual(0, level.nodes[3].owner, "neutral stays neutral");
            Assert.AreEqual(2, level.nodes[2].gain);
            Assert.AreEqual(300, level.nodes[0].y, "only left and right swap");

            Assert.AreEqual(660, level.rocks[0].x1);
            Assert.AreEqual(610, level.rocks[0].x2);
            Assert.AreEqual(760, level.webs[0].x);
            Assert.AreEqual(-1, level.weather[0].windX);
            Assert.AreEqual(0.5f, level.weather[0].windY);
            Assert.AreEqual("Duel", level.nameEn);

            Assert.AreEqual(100, source.nodes[0].x, "the server's copy of the map is left untouched");
        }

        [Test]
        public void Apply_PutsNodesAndRoutesWhereTheServerHasThem()
        {
            var sim = SwarmSim.Remote(Map(), new Balance(), 1);
            sim.Apply(new Snapshot
            {
                time = 12.5f,
                honey = new float[] { 0, 40, 7 },
                nodes = new[] { N(1, 14.5f, 2, 3), N(2, 8), new SnapshotNode { o = -1, c = 0, l = 1, r = new int[0], s = -1 }, N(1, 3) },
                units = new float[0],
            });

            Assert.AreEqual(12.5f, sim.Time);
            Assert.AreEqual(40, sim.Honey[1]);
            Assert.AreEqual(7, sim.Honey[2]);
            Assert.AreEqual(14.5f, sim.Nodes[0].Count);
            CollectionAssert.AreEqual(new[] { 2, 3 }, sim.Nodes[0].Links.ConvertAll(link => link.Target));
            Assert.AreEqual(1, sim.Nodes[3].Owner);
            Assert.AreEqual(-1, sim.Nodes[2].Owner, "a flower bed has no owner");
            Assert.IsTrue(float.IsPositiveInfinity(sim.Nodes[2].Stock));
        }

        [Test]
        public void Apply_SwapsSidesAndMirrorsBeesForSideTwo()
        {
            var sim = SwarmSim.Remote(Map(), new Balance(), 2);
            sim.Apply(new Snapshot
            {
                time = 1,
                honey = new float[] { 0, 40, 7 },
                nodes = new[] { N(1, 10), N(2, 10), N(-1, 0), N(2, 5) },
                units = new float[] { 150, 300, 2, 1, 0, 0, 700, 280, 1, 0, 1, 0 },
            });

            Assert.AreEqual(7, sim.Honey[SwarmSim.Player], "the server's side 2 is this player's honey");
            Assert.AreEqual(40, sim.Honey[2]);
            Assert.AreEqual(2, sim.Nodes[0].Owner);
            Assert.AreEqual(1, sim.Nodes[1].Owner);
            Assert.AreEqual(1, sim.Nodes[3].Owner);

            Assert.AreEqual(2, sim.Units.Count);
            Assert.AreEqual(810, sim.Units[0].X);
            Assert.AreEqual(300, sim.Units[0].Y);
            Assert.AreEqual(SwarmSim.Player, sim.Units[0].Owner);
            Assert.AreEqual(0, sim.Units[0].Target);
            Assert.AreEqual(260, sim.Units[1].X);
            Assert.AreEqual(2, sim.Units[1].Owner);
        }

        [Test]
        public void Apply_ReusesBeesAndDropsTheOnesThatAreGone()
        {
            var sim = SwarmSim.Remote(Map(), new Balance(), 1);
            Snapshot many = State(N(1, 10), N(2, 10), N(-1, 0), N(0, 5));
            many.units = new float[] { 100, 300, 1, 0, 1, 0, 120, 300, 1, 0, 1, 0, 140, 300, 1, 0, 1, 1 };
            sim.Apply(many);
            Unit first = sim.Units[0];
            Assert.AreEqual(3, sim.Units.Count);
            Assert.AreEqual(1, sim.Units[2].Carry);

            Snapshot fewer = State(N(1, 10), N(2, 10), N(-1, 0), N(0, 5));
            fewer.units = new float[] { 200, 300, 1, 0, 1, 0 };
            sim.Apply(fewer);
            Assert.AreEqual(1, sim.Units.Count);
            Assert.AreSame(first, sim.Units[0]);
            Assert.AreEqual(200, sim.Units[0].X);
        }

        [Test]
        public void Apply_AnnouncesCapturedAndLostHivesFromThePlayersSide()
        {
            var sim = SwarmSim.Remote(Map(), new Balance(), 2);
            var events = new List<SimEvent>();
            sim.EventHappened += events.Add;

            // in the server's terms: side 2 (this player) takes the neutral hive, side 1 takes this player's home hive
            sim.Apply(State(N(1, 10), N(1, 3), N(-1, 0), N(2, 1)));
            CollectionAssert.AreEquivalent(new[] { SimEvent.HiveLost, SimEvent.HiveCaptured }, events);
        }

        [Test]
        public void Apply_ReportsHitsAndDepletedFlowerBeds()
        {
            var level = Map();
            level.stock = 10;
            var sim = SwarmSim.Remote(level, new Balance(), 1);
            var hits = new List<int>();
            var events = new List<SimEvent>();
            sim.NodeHit += hits.Add;
            sim.EventHappened += events.Add;

            var flower = new SnapshotNode { o = -1, c = 0, l = 1, r = new int[0], s = 0 };
            sim.Apply(State(N(1, 10), N(2, 6), flower, N(0, 5)));
            CollectionAssert.AreEqual(new[] { 1 }, hits, "the enemy hive went from 10 bees to 6");
            CollectionAssert.AreEqual(new[] { SimEvent.FlowerDepleted }, events);
            Assert.IsTrue(sim.Nodes[2].IsDepletedFlower);
        }

        [Test]
        public void Update_BetweenSnapshotsBeesFlyOnAndNothingIsDecidedLocally()
        {
            var sim = SwarmSim.Remote(Map(), new Balance(), 1);
            Snapshot state = State(N(1, 10), N(2, 0.5f), N(-1, 0), N(0, 5));
            state.units = new float[] { 800, 300, 1, 0, 1, 0 };
            sim.Apply(state);

            for (int i = 0; i < 100; i++) sim.Update(0.05f);
            Assert.AreEqual(0, sim.Units.Count, "the bee reached its target and vanished");
            Assert.AreEqual(2, sim.Nodes[1].Owner, "only the server captures hives");
            Assert.IsFalse(sim.IsOver);
            Assert.Greater(sim.Nodes[0].Count, 10, "hives keep growing until the next snapshot");

            sim.Finish(true);
            Assert.IsTrue(sim.IsOver);
            Assert.IsTrue(sim.IsWon);
        }
    }
}
