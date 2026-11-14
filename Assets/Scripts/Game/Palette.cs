using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>Game colors. The array index is the owner: 0 neutral, 1 player, 2 hornets, 3 wasps.</summary>
    internal static class Palette
    {
        public static readonly Color[] OwnerFill = { Hex("c9c0a0"), Hex("f2b632"), Hex("c9452c"), Hex("3a3a3a") };
        public static readonly Color[] OwnerUnit = { Hex("b9b29a"), Hex("ffd21a"), Hex("e0563d"), Hex("1c1c1c") };

        public static readonly Color Background = Hex("2f4a3a");
        public static readonly Color Ambient = Hex("8f8f86");
        public static readonly Color Sunlight = Hex("fff2d6");

        public static readonly Color Bed = Hex("3f7a2a");
        public static readonly Color DepletedBed = Hex("6b5a3e");
        public static readonly Color DepletedPetal = Hex("8a8676");
        public static readonly Color RarePetal = Hex("c9a2ff");
        public static readonly Color Stem = Hex("2f6a22");
        public static readonly Color FlowerCenter = Hex("ffcf33");
        public static readonly Color Dark = Hex("2a1c00");
        public static readonly Color Stump = Hex("7a5434");
        public static readonly Color RockDark = Hex("6e6a62"), RockLight = Hex("8d887d");
        public static readonly Color BushDark = Hex("2f6a22"), BushLight = Hex("4e8f34");
        public static readonly Color HoneyCarrier = Hex("ff9a1f");
        public static readonly Color BlockedMark = Hex("2b2118");   // "no way through" marker: a dark circle with a white cross
        public static readonly Color UpgradeBadgeEdge = Hex("0f4f1a");
        public static readonly Color Selection = Hex("fff6d8");
        public static readonly Color CutTrail = Hex("ff5a3c");
        public static readonly Color DeathPuff = Hex("fff6d8");
        public static readonly Color WindGust = new Color(1f, 1f, 1f, 0.5f);
        public static readonly Color RainDrop = new Color(0.8f, 0.9f, 1f, 0.6f);
        public static readonly Color UpgradeBadge = Hex("2a8a2a");

        // Interface: cream cards, brown "ink", amber accents.
        public static readonly Color UiCard = Hex("fff5da");
        public static readonly Color UiCardEdge = Hex("e9d3a2");
        public static readonly Color UiOutline = Hex("7a5230");
        public static readonly Color UiInk = Hex("4a2c12");
        public static readonly Color UiMuted = Hex("8d6e4b");
        public static readonly Color UiAccentText = Hex("b06a00");
        public static readonly Color UiHoney = Hex("ffc53a");
        public static readonly Color UiHoneyEdge = Hex("dc930f");
        public static readonly Color UiHoneyOutline = Hex("8a5200");
        public static readonly Color UiWood = Hex("f6e2b3");
        public static readonly Color UiWoodEdge = Hex("d6b97c");
        public static readonly Color UiStar = Hex("f5a300");
        public static readonly Color UiStarEmpty = Hex("dcc594");
        public static readonly Color UiChip = new Color(0.48f, 0.32f, 0.19f, 0.13f);
        public static readonly Color UiText = Hex("fff5da");                              // text on the dark HUD pills
        public static readonly Color UiPill = new Color(0.17f, 0.11f, 0.05f, 0.84f);
        public static readonly Color UiPillOutline = new Color(1f, 0.9f, 0.62f, 0.28f);
        public static readonly Color UiOverlay = new Color(0.12f, 0.09f, 0.03f, 0.62f);

        public static Color Season(string season)
        {
            switch (season)
            {
                case "spring": return Hex("7dbb55");
                case "autumn": return Hex("b08a3e");
                case "final": return Hex("8b7f63");
                default: return Hex("6aa544");
            }
        }

        public static Color Hex(string hex)
        {
            ColorUtility.TryParseHtmlString("#" + hex, out Color color);
            return color;
        }
    }
}
