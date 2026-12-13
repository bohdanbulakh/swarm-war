using System;
using System.Collections.Generic;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// Building blocks of the 3D scene: Unity's built-in meshes, materials by color, flat sprites, lines, text
    /// and replacement of procedural figures with ready-made models from Assets/Resources/Models.
    /// </summary>
    internal class ViewKit
    {
        public readonly Mesh Sphere, Cylinder, Cube;
        public readonly Sprite Circle, Star, Web, Ring, Arrow, Cross;
        public readonly Material SpriteMaterial;
        public readonly Font Font;

        private readonly Material litTemplate;
        private readonly Dictionary<Color, Material> litByColor = new Dictionary<Color, Material>();
        private readonly Dictionary<(Material, Color), Material> tintedByColor = new Dictionary<(Material, Color), Material>();
        private readonly Dictionary<Material, Material> texturedCopies = new Dictionary<Material, Material>();
        private readonly Dictionary<string, GameObject[]> models = new Dictionary<string, GameObject[]>();

        public ViewKit()
        {
            Font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            Circle = MakeSprite((x, y) => 1f - Mathf.Sqrt(x * x + y * y));
            Web = MakeSprite(WebShape, 256);
            Ring = MakeSprite((x, y) => 0.07f - Mathf.Abs(Mathf.Sqrt(x * x + y * y) - 0.9f), 256);
            // Cross: two diagonal bars.
            Cross = MakeSprite((x, y) => Mathf.Min(0.2f - Mathf.Min(Mathf.Abs(x - y), Mathf.Abs(x + y)) * 0.707f, 0.8f - Mathf.Max(Mathf.Abs(x), Mathf.Abs(y))));
            // Up arrow: a triangle above a rectangular stem.
            Arrow = MakeSprite((x, y) => y > 0.05f
                ? (0.95f - y) * 0.6f - Mathf.Abs(x) * 0.78f
                : Mathf.Min(Mathf.Min(y + 0.85f, 0.3f - Mathf.Abs(x)), 0.2f));
            Star = MakeSprite((x, y) => 0.72f + 0.28f * Mathf.Cos(8f * Mathf.Atan2(y, x)) - Mathf.Sqrt(x * x + y * y));

            // The same sizes as Unity's primitives, built here: GameObject.CreatePrimitive also adds a collider, and the
            // physics module is not in the game build.
            Sphere = SphereMesh();
            Cylinder = CylinderMesh();
            Cube = CubeMesh();

            // The lit shader (Standard) is taken from a model's material: the models are in Resources, so it is in the build.
            var bee = Resources.Load<GameObject>("Models/bee/bee");
            Renderer beeRenderer = bee != null ? bee.GetComponentInChildren<Renderer>(true) : null;
            litTemplate = new Material(beeRenderer != null ? beeRenderer.sharedMaterial.shader : Shader.Find("Standard"));

            var probe = new GameObject("probe").AddComponent<SpriteRenderer>();
            SpriteMaterial = probe.sharedMaterial;
            UnityEngine.Object.Destroy(probe.gameObject);
        }

        /// <summary>A matte lit material of the given color; identical colors share one material.</summary>
        public Material Lit(Color color)
        {
            if (litByColor.TryGetValue(color, out Material material)) return material;
            material = new Material(litTemplate) { color = color };
            material.SetFloat("_Glossiness", 0.12f);
            litByColor[color] = material;
            return material;
        }

        /// <summary>A copy of the model's material tinted with a color: the texture stays and the color is multiplied onto it.</summary>
        public Material Tinted(Material original, Color color)
        {
            if (tintedByColor.TryGetValue((original, color), out Material material)) return material;
            material = new Material(original) { color = color };
            material.SetFloat("_Glossiness", 0.12f);
            tintedByColor[(original, color)] = material;
            return material;
        }

        /// <summary>Paints a part of a figure in the owner's color.</summary>
        public void Paint(TeamPart part, Color color)
        {
            color *= part.Shade;
            color.a = 1;
            Material material = part.Base == null ? Lit(color) : Tinted(part.Base, color);
            Material[] materials = part.Renderer.sharedMaterials;
            materials[part.Slot] = material;
            part.Renderer.sharedMaterials = materials;
        }

        public MeshRenderer NewMesh(Transform parent, Mesh mesh, Vector3 localPosition, Vector3 localScale, Color color, bool castShadows = true)
        {
            var gameObject = new GameObject(mesh.name);
            gameObject.transform.SetParent(parent, false);
            gameObject.transform.localPosition = localPosition;
            gameObject.transform.localScale = localScale;
            gameObject.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = gameObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = Lit(color);
            renderer.shadowCastingMode = castShadows ? UnityEngine.Rendering.ShadowCastingMode.On : UnityEngine.Rendering.ShadowCastingMode.Off;
            return renderer;
        }

        /// <summary>Sprite; <paramref name="sizeInWorld"/> is the diameter in world units.</summary>
        public SpriteRenderer NewSprite(Transform parent, Sprite sprite, Vector3 localPosition, float sizeInWorld, Color color, int sortingOrder)
        {
            var spriteRenderer = new GameObject(sprite.name).AddComponent<SpriteRenderer>();
            spriteRenderer.transform.SetParent(parent, false);
            spriteRenderer.transform.localPosition = localPosition;
            spriteRenderer.transform.localScale = Vector3.one * sizeInWorld;
            spriteRenderer.sprite = sprite;
            spriteRenderer.color = color;
            spriteRenderer.sortingOrder = sortingOrder;
            return spriteRenderer;
        }

        /// <summary>A sprite lying on the ground (facing up).</summary>
        public SpriteRenderer NewGroundSprite(Transform parent, Sprite sprite, Vector3 position, float sizeInWorld, Color color, int sortingOrder)
        {
            SpriteRenderer spriteRenderer = NewSprite(parent, sprite, position, sizeInWorld, color, sortingOrder);
            spriteRenderer.transform.localRotation = Quaternion.Euler(90, 0, 0);
            return spriteRenderer;
        }

        /// <summary>Line; <paramref name="flat"/> — it lies on the ground, otherwise it turns toward the camera.</summary>
        public LineRenderer NewLine(Transform parent, float width, Color color, int sortingOrder, bool flat)
        {
            var line = new GameObject("line").AddComponent<LineRenderer>();
            line.transform.SetParent(parent, false);
            line.sharedMaterial = SpriteMaterial;
            line.useWorldSpace = true;
            line.positionCount = 2;
            line.startWidth = line.endWidth = width;
            line.startColor = line.endColor = color;
            line.sortingOrder = sortingOrder;
            line.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            line.receiveShadows = false;
            if (flat)
            {
                line.alignment = LineAlignment.TransformZ;
                line.transform.rotation = Quaternion.Euler(90, 0, 0);
            }
            return line;
        }

        public TextMesh NewText(Transform parent, Vector3 localPosition, float characterSize, Color color, int sortingOrder)
        {
            var text = new GameObject("text").AddComponent<TextMesh>();
            text.transform.SetParent(parent, false);
            text.transform.localPosition = localPosition;
            text.font = Font;
            text.fontSize = 64;
            text.characterSize = characterSize;
            text.fontStyle = FontStyle.Bold;
            text.anchor = TextAnchor.MiddleCenter;
            text.alignment = TextAlignment.Center;
            text.color = color;

            var meshRenderer = text.GetComponent<MeshRenderer>();
            meshRenderer.sharedMaterial = Font.material;
            meshRenderer.sortingOrder = sortingOrder;
            return text;
        }

        /// <summary>
        /// A ready-made model from Assets/Resources/Models: a file &lt;name&gt; (FBX, OBJ or prefab) or a folder &lt;name&gt; with several variants,
        /// from which variant number <paramref name="variant"/> is taken (wrapping around).
        /// The model is placed on the ground and scaled so that its width equals <paramref name="width"/>.
        /// Returns null when there is no model: a procedural figure is built instead.
        /// </summary>
        public GameObject TryModel(string name, Transform parent, float width, int variant = 0)
        {
            GameObject[] variants = Models(name);
            if (variants.Length == 0) return null;

            GameObject instance = UnityEngine.Object.Instantiate(variants[Mathf.Abs(variant) % variants.Length], parent, false);
            instance.transform.localPosition = Vector3.zero;
            AttachLooseTextures(instance, name);
            var renderers = instance.GetComponentsInChildren<Renderer>();
            if (renderers.Length == 0) return instance;

            Bounds bounds = renderers[0].bounds;
            foreach (var renderer in renderers) bounds.Encapsulate(renderer.bounds);
            float scale = width / Mathf.Max(0.0001f, Mathf.Max(bounds.size.x, bounds.size.z));
            instance.transform.localScale *= scale;
            instance.transform.localPosition = new Vector3(0, (parent.position.y - bounds.min.y) * scale, 0);
            return instance;
        }

        /// <summary>
        /// Fallback for textures: if Unity did not bind a texture to the model's material during import,
        /// take the image with the same name as the material from the model's folder (Models/&lt;name&gt;/&lt;material&gt;.png).
        /// </summary>
        private void AttachLooseTextures(GameObject instance, string modelName)
        {
            foreach (var renderer in instance.GetComponentsInChildren<Renderer>(true))
            {
                Material[] materials = renderer.sharedMaterials;
                bool changed = false;
                for (int slot = 0; slot < materials.Length; slot++)
                {
                    Material original = materials[slot];
                    if (original == null || !original.HasProperty("_MainTex") || original.mainTexture != null) continue;
                    if (!texturedCopies.TryGetValue(original, out Material textured))
                    {
                        var texture = Resources.Load<Texture2D>("Models/" + modelName + "/" + original.name);
                        textured = texture == null ? original : new Material(original) { name = original.name, mainTexture = texture, color = Color.white };
                        texturedCopies[original] = textured;
                    }
                    if (textured == original) continue;
                    materials[slot] = textured;
                    changed = true;
                }
                if (changed) renderer.sharedMaterials = materials;
            }
        }

        public bool HasModel(string name)
        {
            return Models(name).Length > 0;
        }

        /// <summary>How many variants of the model are in Models/&lt;name&gt;.</summary>
        public int ModelCount(string name)
        {
            return Models(name).Length;
        }

        /// <summary>
        /// The model parts that must be painted in the owner's color: materials with "team" in the name,
        /// or, if there are none, all of the model's materials.
        /// </summary>
        public static List<TeamPart> TeamParts(GameObject model)
        {
            var team = new List<TeamPart>();
            var all = new List<TeamPart>();
            foreach (var renderer in model.GetComponentsInChildren<Renderer>(true))
            {
                Material[] materials = renderer.sharedMaterials;
                for (int slot = 0; slot < materials.Length; slot++)
                {
                    if (materials[slot] == null) continue;
                    var part = new TeamPart { Renderer = renderer, Slot = slot, Base = materials[slot], Shade = 1f };
                    all.Add(part);
                    if (materials[slot].name.IndexOf("team", StringComparison.OrdinalIgnoreCase) >= 0) team.Add(part);
                }
            }
            return team.Count > 0 ? team : all;
        }

        /// <summary>Height of the model above the ground.</summary>
        public static float HeightOf(GameObject model, Transform ground)
        {
            float top = ground.position.y;
            foreach (var renderer in model.GetComponentsInChildren<Renderer>(true)) top = Mathf.Max(top, renderer.bounds.max.y);
            return top - ground.position.y;
        }

        private GameObject[] Models(string name)
        {
            if (models.TryGetValue(name, out GameObject[] variants)) return variants;

            // LoadAll also returns the models' nested objects, so keep only the roots and sort them by name.
            var roots = new List<GameObject>();
            foreach (var asset in Resources.LoadAll<GameObject>("Models/" + name))
                if (asset.transform.parent == null) roots.Add(asset);
            roots.Sort((a, b) => string.CompareOrdinal(a.name, b.name));
            variants = roots.ToArray();
            models[name] = variants;
            return variants;
        }

        /// <summary>Web: eight spokes and four rings that sag between the spokes.</summary>
        private static float WebShape(float x, float y)
        {
            const int spokes = 8;
            const float threadHalfWidth = 0.011f;
            float radius = Mathf.Sqrt(x * x + y * y);
            if (radius > 0.985f) return -1f;

            float angle = Mathf.Atan2(y, x);
            float sector = 2 * Mathf.PI / spokes;
            float fromSpoke = Mathf.Abs(Mathf.Repeat(angle + sector / 2, sector) - sector / 2);
            float toSpoke = radius * Mathf.Sin(fromSpoke);

            float sagged = radius * (1 + 0.09f * Mathf.Abs(Mathf.Sin(spokes / 2f * angle)));
            float toRing = float.MaxValue;
            foreach (float ring in new[] { 0.26f, 0.49f, 0.72f, 0.95f }) toRing = Mathf.Min(toRing, Mathf.Abs(sagged - ring));

            return threadHalfWidth - Mathf.Min(toSpoke, toRing);
        }

        // ---------- meshes ----------
        // Unity draws the faces whose corners go clockwise as seen from outside.

        /// <summary>A smooth sphere of diameter 1, like Unity's Sphere primitive.</summary>
        private static Mesh SphereMesh(int around = 24, int rings = 16)
        {
            var vertices = new List<Vector3>();
            var normals = new List<Vector3>();
            var triangles = new List<int>();
            for (int ring = 0; ring <= rings; ring++)
            {
                float polar = Mathf.PI * ring / rings; // from the top
                for (int step = 0; step <= around; step++)
                {
                    float azimuth = 2 * Mathf.PI * step / around;
                    var normal = new Vector3(Mathf.Sin(polar) * Mathf.Cos(azimuth), Mathf.Cos(polar), Mathf.Sin(polar) * Mathf.Sin(azimuth));
                    vertices.Add(normal * 0.5f);
                    normals.Add(normal);
                }
            }
            for (int ring = 0; ring < rings; ring++)
                for (int step = 0; step < around; step++)
                {
                    int topLeft = ring * (around + 1) + step;
                    AddQuad(triangles, topLeft, topLeft + 1, topLeft + around + 2, topLeft + around + 1);
                }
            return NewMesh("Sphere", vertices, normals, triangles);
        }

        /// <summary>A cylinder of diameter 1 and height 2 standing on the Y axis, like Unity's Cylinder primitive.</summary>
        private static Mesh CylinderMesh(int around = 24)
        {
            var vertices = new List<Vector3>();
            var normals = new List<Vector3>();
            var triangles = new List<int>();
            for (int step = 0; step <= around; step++)
            {
                float azimuth = 2 * Mathf.PI * step / around;
                var normal = new Vector3(Mathf.Cos(azimuth), 0, Mathf.Sin(azimuth));
                vertices.Add(normal * 0.5f + Vector3.up);
                vertices.Add(normal * 0.5f + Vector3.down);
                normals.Add(normal);
                normals.Add(normal);
            }
            for (int step = 0; step < around; step++)
                AddQuad(triangles, step * 2, step * 2 + 2, step * 2 + 3, step * 2 + 1);

            foreach (float y in new[] { 1f, -1f })
            {
                int center = vertices.Count;
                vertices.Add(new Vector3(0, y, 0));
                normals.Add(new Vector3(0, y, 0));
                for (int step = 0; step < around; step++)
                {
                    float azimuth = 2 * Mathf.PI * step / around;
                    vertices.Add(new Vector3(Mathf.Cos(azimuth) * 0.5f, y, Mathf.Sin(azimuth) * 0.5f));
                    normals.Add(new Vector3(0, y, 0));
                }
                for (int step = 0; step < around; step++)
                {
                    int current = center + 1 + step;
                    int next = center + 1 + (step + 1) % around;
                    // Seen from above the angle grows counterclockwise, seen from below clockwise
                    if (y > 0) triangles.AddRange(new[] { center, next, current });
                    else triangles.AddRange(new[] { center, current, next });
                }
            }
            return NewMesh("Cylinder", vertices, normals, triangles);
        }

        /// <summary>A cube with edges of 1, like Unity's Cube primitive.</summary>
        private static Mesh CubeMesh()
        {
            var vertices = new List<Vector3>();
            var normals = new List<Vector3>();
            var triangles = new List<int>();
            (Vector3 normal, Vector3 up)[] faces =
            {
                (Vector3.right, Vector3.up), (Vector3.left, Vector3.up), (Vector3.forward, Vector3.up), (Vector3.back, Vector3.up),
                (Vector3.up, Vector3.forward), (Vector3.down, Vector3.forward),
            };
            foreach (var (normal, up) in faces)
            {
                Vector3 right = Vector3.Cross(normal, up); // to the right as seen from outside
                int first = vertices.Count;
                foreach (Vector3 corner in new[] { up - right, up + right, -up + right, -up - right })
                {
                    vertices.Add((normal + corner) * 0.5f);
                    normals.Add(normal);
                }
                AddQuad(triangles, first, first + 1, first + 2, first + 3);
            }
            return NewMesh("Cube", vertices, normals, triangles);
        }

        /// <summary>Two triangles for corners given clockwise as seen from outside.</summary>
        private static void AddQuad(List<int> triangles, int a, int b, int c, int d)
        {
            triangles.AddRange(new[] { a, b, c, a, c, d });
        }

        private static Mesh NewMesh(string name, List<Vector3> vertices, List<Vector3> normals, List<int> triangles)
        {
            var mesh = new Mesh { name = name };
            mesh.SetVertices(vertices);
            mesh.SetNormals(normals);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateBounds();
            return mesh;
        }

        /// <summary>
        /// A 1x1 world unit sprite. <paramref name="shape"/> returns the "distance inward" of the shape
        /// for a point with coordinates -1..1: positive inside, negative outside.
        /// </summary>
        private static Sprite MakeSprite(Func<float, float, float> shape, int size = 128)
        {
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, false)
            {
                filterMode = FilterMode.Bilinear,
                wrapMode = TextureWrapMode.Clamp
            };
            var pixels = new Color32[size * size];
            for (int row = 0; row < size; row++)
            {
                for (int column = 0; column < size; column++)
                {
                    float x = (column + 0.5f) / size * 2 - 1;
                    float y = (row + 0.5f) / size * 2 - 1;
                    float alpha = Mathf.Clamp01(shape(x, y) * size / 2f);
                    pixels[row * size + column] = new Color32(255, 255, 255, (byte)(alpha * 255));
                }
            }
            texture.SetPixels32(pixels);
            texture.Apply();
            return Sprite.Create(texture, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), size);
        }
    }
}
