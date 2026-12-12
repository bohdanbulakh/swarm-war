using System;
using System.Runtime.InteropServices;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// The link to the site the game is embedded in (web/src/services/bridge.ts): the page address tells the mode, and messages go
    /// to the page through Assets/Plugins/WebGL/SwarmBridge.jslib. Messages from the page arrive in
    /// <see cref="GameView.OnBridgeMessage"/>. Outside a browser the game is never embedded and Post does nothing.
    /// </summary>
    internal static class WebBridge
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")]
        private static extern void SwarmBridge_Post(string json);
#else
        private static void SwarmBridge_Post(string json) { }
#endif

        /// <summary>The game runs inside the site (/game/?embed=1), so it can send the player back to the home page.</summary>
        public static bool IsEmbedded => Param("embed") == "1";

        /// <summary>An online battle: the site passes the server's state in and the player's actions out.</summary>
        public static bool IsOnline => IsEmbedded && Param("online") == "1";

        /// <summary>The site's language (uk or en), or null.</summary>
        public static string Language => Param("lang");

        public static void Post(string type, string fieldsJson = null)
        {
            SwarmBridge_Post(fieldsJson == null ? $"{{\"type\":\"{type}\"}}" : $"{{\"type\":\"{type}\",{fieldsJson}}}");
        }

        public static void PostAction(string kind, int node, int target = -1)
        {
            string fields = target >= 0 ? $"\"kind\":\"{kind}\",\"from\":{node},\"to\":{target}" : $"\"kind\":\"{kind}\",\"node\":{node}";
            Post("action", $"\"action\":{{{fields}}}");
        }

        private static string Param(string name)
        {
            string url = Application.absoluteURL ?? "";
            int query = url.IndexOf('?');
            if (query < 0) return null;
            int hash = url.IndexOf('#', query);
            string search = hash < 0 ? url.Substring(query + 1) : url.Substring(query + 1, hash - query - 1);
            foreach (string pair in search.Split('&'))
            {
                int equals = pair.IndexOf('=');
                string key = equals < 0 ? pair : pair.Substring(0, equals);
                if (key == name) return equals < 0 ? "" : Uri.UnescapeDataString(pair.Substring(equals + 1));
            }
            return null;
        }
    }
}
