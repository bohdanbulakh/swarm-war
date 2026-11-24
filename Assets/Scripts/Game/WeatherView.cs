using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// Shows the weather over the glade. During rain, drops fall and the sun, sky and shadows dim;
    /// during wind, light gusts sweep over the ground in the direction it blows. Weather comes and goes smoothly.
    /// </summary>
    internal class WeatherView
    {
        private const float FadeSeconds = 1.2f;
        private const float DropsPerSecond = 1400f;
        private const float CloudHeight = 3.5f, DropSpeed = 6f;
        private const float SunIntensity = 1.05f, RainSunIntensity = 0.45f;
        private const float RainAmbientShare = 0.62f, RainBackgroundShare = 0.55f;

        private readonly CameraRig cameraRig;
        private const float GustsPerSecond = 90f, GustSpeed = 3.4f, GustHeight = 0.4f;

        private readonly ParticleSystem rain, wind;
        private float rainAmount;   // 0 = dry, 1 = downpour
        private float windAmount;   // 0 = calm, 1 = full-strength wind

        public WeatherView(ViewKit kit, CameraRig cameraRig, Transform parent)
        {
            this.cameraRig = cameraRig;
            rain = BuildRain(kit, parent);
            wind = BuildWind(kit, parent);
        }

        /// <summary>How "wet" it is right now, 0..1. Needed to dim the route lines.</summary>
        public float RainAmount => rainAmount;

        public void Sync(SwarmSim simulation)
        {
            WeatherData weather = simulation.CurrentWeather();
            bool isRaining = weather != null && weather.type == "rain";
            rainAmount = Mathf.MoveTowards(rainAmount, isRaining ? 1 : 0, Time.deltaTime / FadeSeconds);

            ParticleSystem.EmissionModule emission = rain.emission;
            emission.rateOverTime = DropsPerSecond * rainAmount;

            bool isWindy = weather != null && weather.type == "wind";
            windAmount = Mathf.MoveTowards(windAmount, isWindy ? 1 : 0, Time.deltaTime / FadeSeconds);
            if (isWindy)
            {
                // The layout's Y axis goes into the depth of the scene, so in the world it becomes -Z.
                Vector3 blow = new Vector3(weather.windX, 0, -weather.windY).normalized * GustSpeed;
                ParticleSystem.VelocityOverLifetimeModule velocity = wind.velocityOverLifetime;
                velocity.x = blow.x;
                velocity.y = 0;
                velocity.z = blow.z;
            }
            ParticleSystem.EmissionModule gusts = wind.emission;
            gusts.rateOverTime = GustsPerSecond * windAmount;

            cameraRig.Sun.intensity = Mathf.Lerp(SunIntensity, RainSunIntensity, rainAmount);
            RenderSettings.ambientLight = Color.Lerp(Palette.Ambient, Palette.Ambient * RainAmbientShare, rainAmount);
            cameraRig.Camera.backgroundColor = Color.Lerp(Palette.Background, Palette.Background * RainBackgroundShare, rainAmount);
        }

        /// <summary>Wind gusts: long light streaks low over the ground that fly with the wind and fade out smoothly.</summary>
        private static ParticleSystem BuildWind(ViewKit kit, Transform parent)
        {
            var air = new GameObject("wind");
            air.transform.SetParent(parent, false);
            air.transform.position = Vector3.up * GustHeight;

            var particles = air.AddComponent<ParticleSystem>();
            particles.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);

            ParticleSystem.MainModule main = particles.main;
            main.loop = true;
            main.playOnAwake = false;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startLifetime = 1.3f;
            main.startSpeed = 0;
            main.startSize = 0.03f;
            main.startColor = Palette.WindGust;
            main.maxParticles = 400;

            ParticleSystem.EmissionModule emission = particles.emission;
            emission.rateOverTime = 0;

            ParticleSystem.ShapeModule shape = particles.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(Board.Width * Board.WorldUnitsPerPixel + 6f, 0.5f, Board.Height * Board.WorldUnitsPerPixel + 6f);

            ParticleSystem.VelocityOverLifetimeModule velocity = particles.velocityOverLifetime;
            velocity.enabled = true;
            velocity.space = ParticleSystemSimulationSpace.World;
            velocity.x = GustSpeed;
            velocity.y = 0;
            velocity.z = 0;

            // A streak fades in, flies and melts away instead of blinking.
            ParticleSystem.ColorOverLifetimeModule fade = particles.colorOverLifetime;
            fade.enabled = true;
            var gradient = new Gradient();
            gradient.SetKeys(
                new[] { new GradientColorKey(Color.white, 0), new GradientColorKey(Color.white, 1) },
                new[] { new GradientAlphaKey(0, 0), new GradientAlphaKey(1, 0.25f), new GradientAlphaKey(1, 0.65f), new GradientAlphaKey(0, 1) });
            fade.color = gradient;

            var renderer = air.GetComponent<ParticleSystemRenderer>();
            renderer.renderMode = ParticleSystemRenderMode.Stretch;
            renderer.lengthScale = 1f;
            renderer.velocityScale = 0.2f;
            renderer.sharedMaterial = new Material(kit.SpriteMaterial) { mainTexture = kit.Circle.texture };
            renderer.sortingOrder = 19;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;

            particles.Play();
            return particles;
        }

        /// <summary>The cloud: a rectangle above the glade from which stretched drops fall.</summary>
        private static ParticleSystem BuildRain(ViewKit kit, Transform parent)
        {
            var cloud = new GameObject("rain");
            cloud.transform.SetParent(parent, false);
            cloud.transform.position = Vector3.up * CloudHeight;
            cloud.transform.rotation = Quaternion.Euler(84, 0, 0);     // the cloud's "forward" points down, slightly slanted

            var particles = cloud.AddComponent<ParticleSystem>();
            particles.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);

            ParticleSystem.MainModule main = particles.main;
            main.loop = true;
            main.playOnAwake = false;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startLifetime = CloudHeight / DropSpeed;
            main.startSpeed = DropSpeed;
            main.startSize = 0.022f;
            main.startColor = Palette.RainDrop;
            main.maxParticles = 2500;

            ParticleSystem.EmissionModule emission = particles.emission;
            emission.rateOverTime = 0;

            // The cloud is bigger than the glade: because of the camera pitch, drops are visible over the far edge too.
            ParticleSystem.ShapeModule shape = particles.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(Board.Width * Board.WorldUnitsPerPixel + 8f, Board.Height * Board.WorldUnitsPerPixel + 8f, 0.01f);

            var renderer = cloud.GetComponent<ParticleSystemRenderer>();
            renderer.renderMode = ParticleSystemRenderMode.Stretch;
            renderer.lengthScale = 9f;
            renderer.velocityScale = 0f;
            renderer.sharedMaterial = new Material(kit.SpriteMaterial) { mainTexture = kit.Circle.texture };
            renderer.sortingOrder = 20;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;

            particles.Play();
            return particles;
        }
    }
}
