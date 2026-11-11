using System;

namespace SwarmWar.Core
{
    // Level data. Read from Assets/Resources/Levels/level_XX.json.
    // Field names match the JSON keys, so they cannot be renamed separately from the level files.
    // Coordinates are in 960x600 "layout pixels", with the Y axis pointing down.

    [Serializable]
    public class NodeData
    {
        public string kind = "hive";   // hive | guard | flower
        public float x, y;
        public int owner;              // 0 neutral, 1 player, 2 hornets, 3 wasps
        public float count;
        public int level = 1;
        public int gain = 1;           // for a flower bed: honey per trip
    }

    [Serializable]
    public class RockData
    {
        public float x1, y1, x2, y2;   // ends of the stone wall
    }

    [Serializable]
    public class WebData
    {
        public float x, y;
        public float radius;
    }

    [Serializable]
    public class WeatherData
    {
        public float start;            // when it starts, s
        public float duration;         // how long it lasts, s
        public string type;            // rain | wind
        public float windX, windY;     // wind direction
    }

    [Serializable]
    public class AiData
    {
        public int owner;
        public float thinkInterval = 3;    // how often the AI makes a decision, s
        public float minBeesToAttack = 12; // minimum bees in a nest to attack
        public float caution = 1;          // how many times stronger than the target it must be
        public float income;               // passive honey per second
        public float delay;                // pause before the first decision, s
        public float grow = 1;             // nest growth multiplier
        public int flowers;                // how many routes to flower beds to keep
        public int flowerAfter = 1;        // number of nests at which gathering starts
    }

    [Serializable]
    public class LevelData
    {
        public string name, season, hint;
        public string nameEn, hintEn;  // English name and hint; name and hint hold the Ukrainian ones
        public float par;              // time for three stars, s
        public float stock;            // nectar stock of a flower bed (0 = infinite)
        public AiData[] ai = Array.Empty<AiData>();
        public NodeData[] nodes = Array.Empty<NodeData>();
        public RockData[] rocks = Array.Empty<RockData>();
        public WebData[] webs = Array.Empty<WebData>();
        public WeatherData[] weather = Array.Empty<WeatherData>();
    }

    // Balance. Read from Assets/Resources/balance.json.
    [Serializable]
    public class Balance
    {
        public float growthPerLevel = 0.8f;      // bees per second per hive level
        public int capBase = 20, capPerLevel = 20;
        public int[] upgradeCost = { 30, 60 };   // honey for the 2nd and 3rd level
        public float hiveEmitInterval = 0.33f;   // pause between bees on a route to a hive
        public float flowerEmitInterval = 1f;    // ... to a flower bed
        public float unitSpeed = 95f;
        public float guardRange = 95f, guardInterval = 0.45f;
        public float nodeBlockRadius = 12f, webSlow = 0.35f, windFactor = 0.4f;
        public int clumpArrivals = 6;            // how many arrivals within the window form a clump
        public float clumpWindow = 1f, clumpDamage = 1.5f;
        public float arriveRadius = 18f, collideRadius = 7f, aiRange = 460f;
    }
}
