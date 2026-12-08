using System;
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Tests
{
    /// <summary>
    /// The game's rules and the server's port of them (server/src/sim/swarm-sim.ts) must agree: online battles are
    /// decided by the server, offline ones here. Both play the scenarios in server/test/fixtures/shared-scenarios.json
    /// (the server side: server/test/sim.spec.ts) and must reach the expected state.
    /// </summary>
    public class SharedScenarioTests
    {
        private const float Step = 0.05f;

        [Serializable] private class ScenarioList { public Scenario[] items; }
        [Serializable] private class Scenario { public string name; public LevelData level; public float duration; public ScenarioStep[] steps; public Expected expect; }
        [Serializable] private class ScenarioStep { public float at; public string @do; public int owner, from, to, node; }
        [Serializable] private class Expected { public string[] results; public ExpectedNode[] nodes; public float honey1; }
        [Serializable] private class ExpectedNode { public int owner, level; public float count; }

        private static IEnumerable<TestCaseData> Scenarios()
        {
            string path = Path.Combine(Application.dataPath, "../server/test/fixtures/shared-scenarios.json");
            var list = JsonUtility.FromJson<ScenarioList>("{\"items\":" + File.ReadAllText(path) + "}");
            foreach (var scenario in list.items) yield return new TestCaseData(scenario).SetName("Shared: " + scenario.name);
        }

        [TestCaseSource(nameof(Scenarios))]
        public void PlaysLikeTheServer(object boxed)
        {
            var scenario = (Scenario)boxed;
            var sim = new SwarmSim(scenario.level, new Balance(), 7);
            var results = new List<string>();
            var steps = new Queue<ScenarioStep>(scenario.steps);
            int total = Mathf.RoundToInt(scenario.duration / Step);
            for (int i = 0; i <= total; i++)
            {
                while (steps.Count > 0 && steps.Peek().at <= i * Step + 1e-4f) results.Add(Apply(sim, steps.Dequeue()));
                if (i < total) sim.Update(Step);
            }

            CollectionAssert.AreEqual(scenario.expect.results, results);
            Assert.AreEqual(scenario.expect.honey1, sim.Honey[1], 0.5f);
            for (int i = 0; i < sim.Nodes.Count; i++)
            {
                ExpectedNode expected = scenario.expect.nodes[i];
                Assert.AreEqual(expected.owner, sim.Nodes[i].Owner, $"owner of node {i}");
                Assert.AreEqual(expected.level, sim.Nodes[i].Level, $"level of node {i}");
                Assert.AreEqual(expected.count, sim.Nodes[i].Count, 1f, $"bees in node {i}");
            }
        }

        /// <summary>The server checks that a side acts on its own hive; the game's rules know only the player's side.</summary>
        private static string Apply(SwarmSim sim, ScenarioStep step)
        {
            int node = step.@do == "route" ? step.from : step.node;
            if (node >= 0 && node < sim.Nodes.Count && sim.Nodes[node].Owner != step.owner) return "invalid";
            ActionResult result = step.@do == "route" ? sim.ToggleRoute(step.from, step.to) : sim.Upgrade(step.node);
            string name = result.ToString();
            return char.ToLowerInvariant(name[0]) + name.Substring(1);
        }
    }
}
