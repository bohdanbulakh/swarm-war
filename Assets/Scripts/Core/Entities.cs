using System;
using System.Collections.Generic;

namespace SwarmWar.Core
{
    public enum SimEvent { HiveCaptured, GuardCaptured, HiveLost, FlowerDepleted }
    public enum ActionResult { Ok, Removed, Blocked, FlowerDepleted, MaxLevel, NotEnoughHoney, Invalid, MaxRoutesReached }

    /// <summary>A route from a hive to another node.</summary>
    public class Link
    {
        public int Target;          // index of the target node
        public float EmitCooldown;  // time left until the next bee takes off
    }

    public class Node
    {
        public string Kind;
        public float X, Y;
        public float Count;
        public float Stock, InitialStock;   // nectar stock (for a flower bed)
        public float ShootCooldown;         // for a guard nest
        public int Owner, Level, Gain;
        public readonly List<Link> Links = new List<Link>();
        public readonly List<float> RecentArrivals = new List<float>(); // enemy arrival times, for the clump

        public bool IsHive => Kind == "hive";
        public bool IsGuard => Kind == "guard";
        public bool IsFlower => Kind == "flower";
        public bool IsDepletedFlower => IsFlower && Stock <= 0;
    }

    public class Unit
    {
        public float X, Y;
        public int Owner;
        public int Source, Target;  // indices of the nodes it flies from and to
        public int Carry;           // how much honey it carries
        public bool Dead;
    }

    public class Shot
    {
        public float FromX, FromY, ToX, ToY;
        public float TimeLeft;
        public int Owner;   // whose guard fired
    }
}
