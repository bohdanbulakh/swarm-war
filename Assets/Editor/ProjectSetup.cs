using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;

namespace SwarmWar.EditorTools
{
    /// <summary>
    /// On the first opening of the project, creates the scene Assets/Scenes/Main.unity and adds it to the build settings.
    /// The game itself is built from code (GameBootstrap), so the scene stays empty.
    /// </summary>
    [InitializeOnLoad]
    internal static class ProjectSetup
    {
        private const string ScenePath = "Assets/Scenes/Main.unity";

        static ProjectSetup()
        {
            EditorApplication.delayCall += EnsureMainScene;
        }

        [MenuItem("SwarmWar/Create main scene")]
        private static void EnsureMainScene()
        {
            if (File.Exists(ScenePath) || EditorApplication.isPlayingOrWillChangePlaymode) return;
            Directory.CreateDirectory("Assets/Scenes");
            EditorSettings.defaultBehaviorMode = EditorBehaviorMode.Mode3D;
            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            PlayerSettings.productName = "Swarm War";
            AssetDatabase.SaveAssets();
        }
    }
}
