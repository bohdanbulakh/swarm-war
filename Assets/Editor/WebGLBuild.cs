using System;
using System.Linq;
using UnityEditor;
using UnityEditor.Build.Reporting;

namespace SwarmWar.EditorTools
{
    /// <summary>
    /// Batch-mode WebGL build used by the deploy pipeline and by deploy/build-webgl.sh:
    ///   Unity -batchmode -quit -projectPath . -buildTarget WebGL
    ///         -executeMethod SwarmWar.EditorTools.WebGLBuild.Build -buildPath Build/WebGL
    /// GameCI passes the output folder as -customBuildPath instead. Exits with code 1 if the build fails.
    /// Compression (gzip) and hashed file names come from the project's player settings;
    /// deploy/nginx.conf serves the files to match.
    /// </summary>
    public static class WebGLBuild
    {
        private const string DefaultPath = "Build/WebGL";

        [MenuItem("SwarmWar/Build WebGL")]
        public static void Build()
        {
            var path = Arg("-buildPath") ?? Arg("-customBuildPath") ?? DefaultPath;
            var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path).ToArray();

            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = scenes,
                locationPathName = path,
                target = BuildTarget.WebGL,
                targetGroup = BuildTargetGroup.WebGL,
                options = BuildOptions.None,
            });

            var summary = report.summary;
            Console.WriteLine($"WebGL build: {summary.result}, {summary.totalSize / 1024} KB, {summary.totalErrors} errors -> {path}");
            if (summary.result != BuildResult.Succeeded && UnityEngine.Application.isBatchMode)
                EditorApplication.Exit(1);
        }

        private static string Arg(string name)
        {
            var args = Environment.GetCommandLineArgs();
            var i = Array.IndexOf(args, name);
            return i >= 0 && i + 1 < args.Length ? args[i + 1] : null;
        }
    }
}
