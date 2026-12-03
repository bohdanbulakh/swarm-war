using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Tests
{
    /// <summary>
    /// Checks every level file in Resources/Levels, so a mistake made while editing JSON by hand shows up here
    /// rather than in the middle of a game.
    /// </summary>
    public class LevelTests
    {
        private const float Width = 960, Height = 600;
        private static readonly string[] Kinds = { "hive", "guard", "flower" };

        private static string LevelsDir => Path.Combine(Application.dataPath, "Resources/Levels");

        private static IEnumerable<TestCaseData> Levels()
        {
            foreach (string path in Directory.GetFiles(LevelsDir, "*.json").OrderBy(file => file))
                yield return new TestCaseData(path).SetName("Level: " + Path.GetFileNameWithoutExtension(path));
        }

        private static LevelData Load(string path)
        {
            return JsonUtility.FromJson<LevelData>(File.ReadAllText(path));
        }

        [Test]
        public void Levels_ThereAreSomeAndTheyAreNumberedWithoutGaps()
        {
            string[] names = Directory.GetFiles(LevelsDir, "*.json").Select(Path.GetFileNameWithoutExtension).OrderBy(name => name).ToArray();
            Assert.IsNotEmpty(names);
            for (int i = 0; i < names.Length; i++) Assert.AreEqual($"level_{i + 1:00}", names[i]);
        }

        [TestCaseSource(nameof(Levels))]
        public void Level_HasTextsInBothLanguagesAndATimeForThreeStars(string path)
        {
            LevelData level = Load(path);
            Assert.IsFalse(string.IsNullOrWhiteSpace(level.name), "name");
            Assert.IsFalse(string.IsNullOrWhiteSpace(level.nameEn), "nameEn");
            Assert.IsFalse(string.IsNullOrWhiteSpace(level.hint), "hint");
            Assert.IsFalse(string.IsNullOrWhiteSpace(level.hintEn), "hintEn");
            Assert.Greater(level.par, 0, "par");
        }

        [TestCaseSource(nameof(Levels))]
        public void Level_NodesAreKnownKindsInsideTheFieldAndApart(string path)
        {
            LevelData level = Load(path);
            var balance = new Balance();
            for (int i = 0; i < level.nodes.Length; i++)
            {
                NodeData node = level.nodes[i];
                CollectionAssert.Contains(Kinds, node.kind, $"node {i}");
                Assert.That(node.x, Is.InRange(0f, Width), $"x of node {i}");
                Assert.That(node.y, Is.InRange(0f, Height), $"y of node {i}");
                Assert.That(node.owner, Is.InRange(0, 3), $"owner of node {i}");
                Assert.LessOrEqual(node.level, SwarmSim.MaxHiveLevel, $"level of node {i}"); // a missing level is read as 1
                Assert.GreaterOrEqual(node.count, 0, $"bees in node {i}");
                if (node.kind == "flower") Assert.GreaterOrEqual(node.gain, 1, $"gain of flower bed {i}");

                for (int j = i + 1; j < level.nodes.Length; j++)
                {
                    float dx = node.x - level.nodes[j].x, dy = node.y - level.nodes[j].y;
                    float distance = (float)Math.Sqrt(dx * dx + dy * dy); // Geometry is internal to SwarmWar.Core
                    Assert.Greater(distance, balance.nodeBlockRadius * 2, $"nodes {i} and {j} overlap");
                }
            }
        }

        [TestCaseSource(nameof(Levels))]
        public void Level_HasThePlayerAndAnEnemyDrivenByAnAi(string path)
        {
            LevelData level = Load(path);
            var hiveOwners = new HashSet<int>(level.nodes.Where(node => node.kind == "hive").Select(node => node.owner));
            Assert.That(hiveOwners, Does.Contain(SwarmSim.Player), "the player has a hive");

            int[] enemies = hiveOwners.Where(owner => owner >= 2).ToArray();
            Assert.IsNotEmpty(enemies, "there is an enemy hive");
            foreach (int enemy in enemies)
                Assert.That(level.ai.Select(ai => ai.owner), Does.Contain(enemy), $"side {enemy} has an AI");
            foreach (AiData ai in level.ai)
            {
                Assert.That(hiveOwners, Does.Contain(ai.owner), $"the AI of side {ai.owner} has a hive");
                Assert.Greater(ai.thinkInterval, 0, $"thinkInterval of side {ai.owner}");
            }
        }

        [TestCaseSource(nameof(Levels))]
        public void Level_WeatherAndObstaclesAreValid(string path)
        {
            LevelData level = Load(path);
            foreach (WeatherData weather in level.weather)
            {
                CollectionAssert.Contains(new[] { "rain", "wind" }, weather.type);
                Assert.Greater(weather.duration, 0);
                if (weather.type == "wind") Assert.IsTrue(weather.windX != 0 || weather.windY != 0, "wind has a direction");
            }
            foreach (WebData web in level.webs) Assert.Greater(web.radius, 0);
            foreach (RockData rock in level.rocks)
                Assert.IsTrue(rock.x1 != rock.x2 || rock.y1 != rock.y2, "a rock wall has length");
        }

        [TestCaseSource(nameof(Levels))]
        public void Level_EveryPlayerHiveHasSomewhereToGo(string path)
        {
            var sim = new SwarmSim(Load(path), new Balance());
            for (int i = 0; i < sim.Nodes.Count; i++)
            {
                Node hive = sim.Nodes[i];
                if (!hive.IsHive || hive.Owner != SwarmSim.Player) continue;
                bool canGo = sim.Nodes.Any(other => other != hive && other.Owner != SwarmSim.Player && sim.IsReachable(hive, other));
                Assert.IsTrue(canGo, $"player hive {i} is walled in");
            }
        }

        [TestCaseSource(nameof(Levels))]
        public void Level_SurvivesAMinuteOfAiPlay(string path)
        {
            // Smoke test: the AI plays against an idle player; nothing throws and the numbers stay sane.
            var sim = new SwarmSim(Load(path), new Balance());
            for (int i = 0; i < 1200 && !sim.IsOver; i++) sim.Update(0.05f);
            foreach (Node node in sim.Nodes)
            {
                Assert.IsFalse(float.IsNaN(node.Count), "a node's bee count is not NaN");
                Assert.GreaterOrEqual(node.Count, 0);
            }
            Assert.IsTrue(sim.Units.All(unit => !float.IsNaN(unit.X) && !float.IsNaN(unit.Y)));
        }

        [Test]
        public void Balance_FileReadsAndUpgradesCostMoreEachLevel()
        {
            string text = File.ReadAllText(Path.Combine(Application.dataPath, "Resources/balance.json"));
            Balance balance = JsonUtility.FromJson<Balance>(text);
            Assert.AreEqual(SwarmSim.MaxHiveLevel - 1, balance.upgradeCost.Length);
            for (int i = 1; i < balance.upgradeCost.Length; i++) Assert.Greater(balance.upgradeCost[i], balance.upgradeCost[i - 1]);
            Assert.Greater(balance.unitSpeed, 0);
            Assert.Greater(balance.capBase + balance.capPerLevel, 0);
        }
    }
}
