using System;
using SwarmWar.Core;

namespace SwarmWar.Game
{
    /// <summary>A message from the site (web/src/services/online.ts) about the online battle: prepare, start, snapshot, end or reset.</summary>
    [Serializable]
    internal class BridgeMessage
    {
        public string type;
        public MapInfo map;
        public int you;             // the side the server gave this player: 1 or 2
        public int winner;          // for "end": the winning side, 0 for a draw
        public Snapshot snapshot;
    }

    [Serializable]
    internal class MapInfo
    {
        public string id;
        public LevelData level;
    }
}
