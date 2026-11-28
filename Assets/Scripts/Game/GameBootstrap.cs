using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>Starts the game in any scene: if there is no GameView yet, creates it after the scene loads.</summary>
    public static class GameBootstrap
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void Init()
        {
            if (Object.FindAnyObjectByType<GameView>() == null)
                new GameObject("SwarmWar").AddComponent<GameView>();
        }
    }
}
