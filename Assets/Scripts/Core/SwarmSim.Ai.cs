using System;
using System.Collections.Generic;
using static SwarmWar.Core.Geometry;

namespace SwarmWar.Core
{
    // AI of the enemy sides.
    public partial class SwarmSim
    {
        private const float AiFlowerSearchRange = 420f;
        private readonly float[] aiTimers = { 0, 0, 2f, 2.5f };

        private AiData FindAi(int owner)
        {
            foreach (var ai in Level.ai)
                if (ai.owner == owner) return ai;
            return null;
        }

        private void UpdateAi(float deltaTime)
        {
            foreach (var ai in Level.ai)
            {
                Honey[ai.owner] += ai.income * deltaTime;
                aiTimers[ai.owner] -= deltaTime;
                if (aiTimers[ai.owner] <= 0 && Time >= ai.delay)
                {
                    aiTimers[ai.owner] = ai.thinkInterval;
                    Think(ai.owner, ai);
                }
            }
        }

        /// <summary>One AI decision for side <paramref name="owner"/>. Public so that tests can drive it too.</summary>
        public void Think(int owner, AiData ai)
        {
            var ownHives = Nodes.FindAll(node => node.Owner == owner && node.IsHive);

            // Remove routes that no longer make sense: to depleted flower beds, to nodes that are already ours, or when the nest is almost empty.
            int flowerRoutes = 0;
            foreach (var hive in ownHives)
            {
                hive.Links.RemoveAll(link =>
                {
                    Node target = Nodes[link.Target];
                    return target.IsFlower ? target.Stock <= 0 : target.Owner == owner || hive.Count < 4;
                });
                flowerRoutes += hive.Links.FindAll(link => Nodes[link.Target].IsFlower).Count;
            }

            foreach (var hive in ownHives)
            {
                if (hive.Links.Count >= hive.Level) continue;
                int hiveIndex = Nodes.IndexOf(hive);

                bool wantsFlower = ai.flowers > 0 && flowerRoutes < ai.flowers && ownHives.Count >= Math.Max(1, ai.flowerAfter);
                if (wantsFlower)
                {
                    int flowerIndex = FindNearestFlower(hive);
                    if (flowerIndex >= 0)
                    {
                        ToggleRoute(hiveIndex, flowerIndex);
                        flowerRoutes++;
                        continue;
                    }
                }

                if (hive.Count < ai.minBeesToAttack) continue;
                int targetIndex = FindAttackTarget(hive, owner, ai);
                if (targetIndex >= 0) ToggleRoute(hiveIndex, targetIndex);
            }

            // Upgrade the largest nest we have enough honey for.
            Node toUpgrade = null;
            foreach (var hive in ownHives)
                if (hive.Level < MaxHiveLevel && Honey[owner] >= UpgradeCost(hive) && (toUpgrade == null || hive.Count > toUpgrade.Count))
                    toUpgrade = hive;
            if (toUpgrade != null) Upgrade(Nodes.IndexOf(toUpgrade));
        }

        private int FindNearestFlower(Node hive)
        {
            int nearest = -1;
            float nearestDistance = AiFlowerSearchRange;
            for (int i = 0; i < Nodes.Count; i++)
            {
                Node node = Nodes[i];
                int index = i;
                if (!node.IsFlower || node.Stock <= 0 || !IsReachable(hive, node) || hive.Links.Exists(link => link.Target == index)) continue;
                float distance = Distance(hive, node);
                if (distance < nearestDistance)
                {
                    nearestDistance = distance;
                    nearest = i;
                }
            }
            return nearest;
        }

        /// <summary>The best target: weak, close, preferably neutral. A lower score is better.</summary>
        private int FindAttackTarget(Node hive, int owner, AiData ai)
        {
            int best = -1;
            float bestScore = float.PositiveInfinity;
            for (int i = 0; i < Nodes.Count; i++)
            {
                Node node = Nodes[i];
                int index = i;
                if (node.IsFlower || node.Owner == owner || hive.Links.Exists(link => link.Target == index) || !IsReachable(hive, node)) continue;

                float distance = Distance(hive, node);
                if (distance > Balance.aiRange || hive.Count < node.Count * ai.caution) continue;

                float score = node.Count + distance * 0.05f - (node.Owner == 0 ? 3 : 0);
                if (score < bestScore)
                {
                    bestScore = score;
                    best = i;
                }
            }
            return best;
        }
    }
}
