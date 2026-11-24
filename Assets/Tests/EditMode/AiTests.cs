using NUnit.Framework;
using SwarmWar.Core;

namespace SwarmWar.Tests
{
    /// <summary>Single decisions of the enemy AI (<see cref="SwarmSim.Think"/>), on small hand-made maps.</summary>
    public class AiTests
    {
        private const int Enemy = 2;

        private static NodeData Node(string kind, float x, float y, int owner, float count, int level = 1)
        {
            return new NodeData { kind = kind, x = x, y = y, owner = owner, count = count, level = level };
        }

        private static AiData Ai(int flowers = 0, float minBees = 10, float caution = 1)
        {
            return new AiData { owner = Enemy, flowers = flowers, minBeesToAttack = minBees, caution = caution };
        }

        private static SwarmSim CreateSim(params NodeData[] nodes)
        {
            return new SwarmSim(new LevelData { par = 60, nodes = nodes }, new Balance());
        }

        [Test]
        public void Attack_PicksTheWeakNeutralHiveOverAStrongerPlayerHive()
        {
            var sim = CreateSim(
                Node("hive", 800, 300, Enemy, 20),
                Node("hive", 600, 300, 0, 5),
                Node("hive", 600, 500, SwarmSim.Player, 15));
            sim.Think(Enemy, Ai());
            Assert.AreEqual(1, sim.Nodes[0].Links.Count);
            Assert.AreEqual(1, sim.Nodes[0].Links[0].Target);
        }

        [Test]
        public void Attack_WaitsUntilTheHiveHasEnoughBees()
        {
            var sim = CreateSim(Node("hive", 800, 300, Enemy, 9), Node("hive", 600, 300, 0, 2));
            sim.Think(Enemy, Ai(minBees: 10));
            Assert.AreEqual(0, sim.Nodes[0].Links.Count);
        }

        [Test]
        public void Attack_CautiousAiDoesNotGoForATargetItCannotOutnumber()
        {
            var sim = CreateSim(Node("hive", 800, 300, Enemy, 15), Node("hive", 600, 300, 0, 10));
            sim.Think(Enemy, Ai(caution: 2)); // needs 20 bees against 10
            Assert.AreEqual(0, sim.Nodes[0].Links.Count);
        }

        [Test]
        public void Attack_IgnoresTargetsOutOfRangeAndBehindRocks()
        {
            var level = new LevelData
            {
                par = 60,
                nodes = new[] { Node("hive", 900, 300, Enemy, 30), Node("hive", 100, 300, 0, 1), Node("hive", 700, 300, 0, 1) },
                rocks = new[] { new RockData { x1 = 800, y1 = 200, x2 = 800, y2 = 400 } },
            };
            var sim = new SwarmSim(level, new Balance());
            sim.Think(Enemy, Ai());
            Assert.AreEqual(0, sim.Nodes[0].Links.Count, "the far hive is beyond aiRange, the near one is behind the rock");
        }

        [Test]
        public void Flowers_SendsAHiveToTheNearestFlowerBedFirst()
        {
            var sim = CreateSim(
                Node("hive", 800, 300, Enemy, 30),
                Node("flower", 700, 300, 0, 0),
                Node("flower", 800, 100, 0, 0),
                Node("hive", 600, 500, 0, 1));
            sim.Think(Enemy, Ai(flowers: 1));
            Assert.AreEqual(1, sim.Nodes[0].Links.Count, "a level-one hive keeps one route");
            Assert.AreEqual(1, sim.Nodes[0].Links[0].Target);
        }

        [Test]
        public void Routes_AreDroppedOnceTheTargetIsOursOrTheHiveIsAlmostEmpty()
        {
            var sim = CreateSim(
                Node("hive", 800, 300, Enemy, 30, level: 2),
                Node("hive", 600, 300, Enemy, 5),
                Node("hive", 800, 500, Enemy, 3),
                Node("hive", 600, 500, 0, 1));
            sim.Nodes[0].Links.Add(new Link { Target = 1 });
            sim.Nodes[2].Links.Add(new Link { Target = 3 });
            sim.Think(Enemy, Ai(minBees: 100));
            Assert.AreEqual(0, sim.Nodes[0].Links.Count, "the target already belongs to the AI");
            Assert.AreEqual(0, sim.Nodes[2].Links.Count, "the hive has fewer than 4 bees left");
        }

        [Test]
        public void Upgrade_SpendsHoneyOnTheBiggestHive()
        {
            var sim = CreateSim(Node("hive", 800, 300, Enemy, 10), Node("hive", 800, 500, Enemy, 25));
            sim.Honey[Enemy] = 35;
            sim.Think(Enemy, Ai(minBees: 100));
            Assert.AreEqual(1, sim.Nodes[0].Level);
            Assert.AreEqual(2, sim.Nodes[1].Level);
            Assert.AreEqual(5, sim.Honey[Enemy], 0.001f);
        }

        [Test]
        public void Think_NeverTouchesAnotherSidesHives()
        {
            var sim = CreateSim(
                Node("hive", 800, 300, Enemy, 30),
                Node("hive", 200, 300, SwarmSim.Player, 30),
                Node("hive", 500, 300, 0, 1));
            sim.Honey[Enemy] = 100;
            sim.Think(Enemy, Ai());
            Assert.AreEqual(0, sim.Nodes[1].Links.Count);
            Assert.AreEqual(1, sim.Nodes[1].Level);
        }

        [Test]
        public void Update_AiStartsOnlyAfterItsDelay()
        {
            var level = new LevelData
            {
                par = 60,
                nodes = new[] { Node("hive", 800, 300, Enemy, 30), Node("hive", 600, 300, 0, 1), Node("hive", 100, 300, SwarmSim.Player, 10) },
                ai = new[] { new AiData { owner = Enemy, thinkInterval = 1, minBeesToAttack = 5, delay = 5 } },
            };
            var sim = new SwarmSim(level, new Balance());
            for (int i = 0; i < 80; i++) sim.Update(0.05f); // 4 s
            Assert.AreEqual(0, sim.Nodes[0].Links.Count);
            for (int i = 0; i < 40; i++) sim.Update(0.05f); // 6 s
            Assert.AreEqual(1, sim.Nodes[0].Links.Count);
        }
    }
}
