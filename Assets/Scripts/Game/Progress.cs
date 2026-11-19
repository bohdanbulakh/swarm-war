using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>Saved progress: the best star count for each level (PlayerPrefs).</summary>
    internal static class Progress
    {
        private const string StarsKeyPrefix = "swarmwar.stars.";

        public static int Stars(int levelIndex)
        {
            return PlayerPrefs.GetInt(StarsKeyPrefix + levelIndex, 0);
        }

        /// <summary>A level unlocks once the previous one is completed with at least one star.</summary>
        public static bool IsUnlocked(int levelIndex)
        {
            return levelIndex == 0 || Stars(levelIndex - 1) > 0;
        }

        /// <summary>Stores the result if it is better than the previous one.</summary>
        public static void SaveStars(int levelIndex, int stars)
        {
            if (stars <= Stars(levelIndex)) return;
            PlayerPrefs.SetInt(StarsKeyPrefix + levelIndex, stars);
            PlayerPrefs.Save();
        }

        public static void Reset(int levelCount)
        {
            for (int i = 0; i < levelCount; i++) PlayerPrefs.DeleteKey(StarsKeyPrefix + i);
        }
    }
}
