using System.Collections.Generic;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>A part of the figure that is tinted in the owner's color.</summary>
    internal struct TeamPart
    {
        public Renderer Renderer;
        public int Slot;            // material index in the renderer
        public Material Base;       // material of the ready-made model (with a texture); null for procedural figures
        public float Shade;         // brightness multiplier, so that adjacent parts differ
    }

    /// <summary>Scene objects of a single node: a hive, a guard nest or a flower bed.</summary>
    internal class NodeView
    {
        public Transform Body;                      // the hive figure, scaled by level
        public Transform Billboard;                 // the number, level and upgrade icon, facing the camera
        public readonly List<TeamPart> TeamParts = new List<TeamPart>();
        public GameObject[] LevelModels;            // separate hive models for each level; null if there is a single model
        public float[] LevelHeights;                // height of each of them
        public float ModelHeight;                   // height of the ready-made guard tower model; 0 if the figure is procedural
        public MeshRenderer Bed;                    // the flower bed's soil
        public readonly List<GameObject> Flowers = new List<GameObject>();   // flower models, hidden once the flower bed has faded
        public SpriteRenderer ClumpGlow;
        public Transform UpgradeButton;             // upgrade button above the hive; visible when there is enough honey
        public SpriteRenderer[] LevelPips;
        public TextMesh CountText, CountShadow, Label;
        public int ShownOwner = -1;
        public bool ShownDepleted;
        public float HitTime = -10f;                // when an enemy bee last hit the node (Time.time)

        public void AddTeamPart(Renderer renderer, float shade)
        {
            TeamParts.Add(new TeamPart { Renderer = renderer, Shade = shade });
        }
    }
}
