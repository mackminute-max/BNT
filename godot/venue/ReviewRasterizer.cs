using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

// Software review for machines where the Windows Godot display driver cannot be opened.
// Geometry is emitted by Godot. This approximates the kit lighting without GPU shaders.
public static class VenueReviewRasterizer
{
    const int Width = 960;
    const int Height = 540;
    const float Near = 0.20f;
    static readonly float Focal = Height * 0.5f / (float)Math.Tan(34.0 * Math.PI / 180.0);

    struct Vertex
    {
        public float X, Y, Z;
        public Vertex(float x, float y, float z) { X = x; Y = y; Z = z; }
        public Vertex Project(float focal)
        {
            return new Vertex(Width * 0.5f + focal * X / Z, Height * 0.5f - focal * Y / Z, 1f / Z);
        }
    }

    static float Edge(Vertex a, Vertex b, float x, float y)
    {
        return (b.X - a.X) * (y - a.Y) - (b.Y - a.Y) * (x - a.X);
    }

    static Vertex IntersectNear(Vertex a, Vertex b)
    {
        float weight = (Near - a.Z) / (b.Z - a.Z);
        return new Vertex(a.X + weight * (b.X - a.X), a.Y + weight * (b.Y - a.Y), Near);
    }

    static float Blend(float a, float b, float t) { return a + (b - a) * t; }
    static int Channel(float c) { return (int)(255 * Math.Max(0f, Math.Min(1f, c)) + 0.5f); }
    static int Pixel(float r, float g, float b)
    {
        return unchecked((int)0xFF000000) | (Channel(r) << 16) | (Channel(g) << 8) | Channel(b);
    }
    static Color ReadColor(BinaryReader reader)
    {
        uint color = reader.ReadUInt32();
        return Color.FromArgb((int)(color >> 24), (int)((color >> 16) & 255), (int)((color >> 8) & 255));
    }

    public static void Render(string path, string destination)
    {
        RenderPair(path, destination, null, 0f, 0f, Color.White, 1f, 1f);
    }

    public static void RenderPair(string path, string destination, string gradedDestination,
        float fogStart, float fogEnd, Color gain, float saturation, float brightness)
    {
        bool lookReview = gradedDestination != null;
        float focal = lookReview ? Height * 0.5f / (float)Math.Tan(28.5 * Math.PI / 180) : Focal;
        var pixels = new int[Width * Height];
        var depth = new float[pixels.Length];
        var triangle = new Vertex[3];
        var clipped = new Vertex[4];
        using (var reader = new BinaryReader(new BufferedStream(File.OpenRead(path), 65536)))
        {
            var top = ReadColor(reader);
            var horizon = ReadColor(reader);
            var haze = ReadColor(reader);
            for (int y = 0; y < Height; y++)
            {
                float blend = Math.Min(1f, y / (Height * 0.49f));
                int sky = Pixel(Blend(top.R, horizon.R, blend) / 255f, Blend(top.G, horizon.G, blend) / 255f,
                    Blend(top.B, horizon.B, blend) / 255f);
                for (int x = 0; x < Width; x++) pixels[y * Width + x] = sky;
            }
            while (reader.BaseStream.Position < reader.BaseStream.Length)
            {
                for (int i = 0; i < 3; i++)
                    triangle[i] = new Vertex(reader.ReadSingle(), reader.ReadSingle(), reader.ReadSingle());
                float r = reader.ReadSingle(), g = reader.ReadSingle(), b = reader.ReadSingle();
                int n = 0;
                for (int i = 0; i < 3; i++)
                {
                    var a = triangle[i];
                    var c = triangle[(i + 1) % 3];
                    if (a.Z >= Near) clipped[n++] = a.Project(focal);
                    if ((a.Z >= Near) != (c.Z >= Near)) clipped[n++] = IntersectNear(a, c).Project(focal);
                }
                float mean = (triangle[0].Z + triangle[1].Z + triangle[2].Z) / 3f;
                float fog = lookReview
                    ? (float)Math.Pow(Clamp((mean - fogStart) / (fogEnd - fogStart)), 1.45f) * 0.72f
                    : 1f - (float)Math.Exp(-0.0015f * Math.Max(0f, mean));
                int color = Pixel(Blend(r, haze.R / 255f, fog), Blend(g, haze.G / 255f, fog), Blend(b, haze.B / 255f, fog));
                for (int i = 1; i + 1 < n; i++) Fill(clipped[0], clipped[i], clipped[i + 1], color, pixels, depth);
            }
        }
        Save(destination, pixels);
        if (lookReview)
            Save(gradedDestination, Grade(pixels, depth, fogEnd * 0.85f, gain, saturation, brightness));
    }

    static void Save(string destination, int[] pixels)
    {
        using (var bitmap = new Bitmap(Width, Height, PixelFormat.Format32bppArgb))
        {
            var region = new Rectangle(0, 0, Width, Height);
            var data = bitmap.LockBits(region, ImageLockMode.WriteOnly, bitmap.PixelFormat);
            Marshal.Copy(pixels, 0, data.Scan0, pixels.Length);
            bitmap.UnlockBits(data);
            bitmap.Save(destination, ImageFormat.Png);
        }
    }

    static float Clamp(float value) { return Math.Max(0f, Math.Min(1f, value)); }

    static float Smooth(float lo, float hi, float value)
    {
        float t = Clamp((value - lo) / (hi - lo));
        return t * t * (3f - 2f * t);
    }

    static float[] LinearChannels()
    {
        var values = new float[256];
        for (int i = 0; i < values.Length; i++)
        {
            float x = i / 255f;
            values[i] = x <= 0.04045f ? x / 12.92f : (float)Math.Pow((x + 0.055f) / 1.055f, 2.4);
        }
        return values;
    }

    static float Display(float linear)
    {
        linear = Clamp(linear);
        return linear < 0.0031308f ? linear * 12.92f : 1.055f * (float)Math.Pow(linear, 1d / 2.4d) - 0.055f;
    }

    static int SampleIndex(int x, int y)
    {
        return Math.Max(0, Math.Min(Width - 1, x)) + Width * Math.Max(0, Math.Min(Height - 1, y));
    }

    static int[] Grade(int[] source, float[] depth, float inkFar, Color gain, float saturation, float brightness)
    {
        var output = new int[source.Length];
        var linear = LinearChannels();
        for (int y = 0; y < Height; y++)
        {
            float v = (y + 0.5f) / Height;
            float band = Smooth(0.22f, 0.5f, Math.Abs(1f - v - 0.47f)) * 0.35f;
            for (int x = 0; x < Width; x++)
            {
                int index = y * Width + x, pixel = source[index];
                float red = linear[(pixel >> 16) & 255], green = linear[(pixel >> 8) & 255], blue = linear[pixel & 255];
                if (band > 0.01f)
                {
                    float axial = band * 2.6f;
                    for (int oy = -1; oy <= 1; oy++)
                    for (int ox = -1; ox <= 1; ox++)
                    {
                        if (ox == 0 && oy == 0) continue;
                        float weight = axial * ((ox != 0 && oy != 0) ? 0.7f : 1f);
                        int adjacent = source[SampleIndex(x + ox, y + oy)];
                        red += Blend(linear[(pixel >> 16) & 255], linear[(adjacent >> 16) & 255], weight);
                        green += Blend(linear[(pixel >> 8) & 255], linear[(adjacent >> 8) & 255], weight);
                        blue += Blend(linear[pixel & 255], linear[adjacent & 255], weight);
                    }
                    red /= 9f; green /= 9f; blue /= 9f;
                }
                float center = depth[index];
                if (center > 1f / inkFar)
                {
                    float left = depth[SampleIndex(x - 2, y)], right = depth[SampleIndex(x + 2, y)];
                    float top = depth[SampleIndex(x, y - 2)], bottom = depth[SampleIndex(x, y + 2)];
                    float curve = (Math.Abs(left + right - 2f * center) + Math.Abs(top + bottom - 2f * center)) / center;
                    float jump = Math.Max(Math.Max(left, right), Math.Max(top, bottom)) - center;
                    float edge = Smooth(0.04f, 0.1f, curve) * (jump >= 0f ? 1f : 0f) + 0.7f * Smooth(0.012f, 0.03f, curve);
                    float ink = Clamp(edge * (1f - Smooth(inkFar * 0.35f, inkFar, 1f / center))) * 0.9f;
                    red = Blend(red, linear[20], ink);
                    green = Blend(green, linear[12], ink);
                    blue = Blend(blue, linear[16], ink);
                }
                red *= brightness * linear[gain.R];
                green *= brightness * linear[gain.G];
                blue *= brightness * linear[gain.B];
                float luminance = red * 0.2126f + green * 0.7152f + blue * 0.0722f;
                float u = (x + 0.5f) / Width - 0.5f, q = v - 0.5f;
                float corner = 1f - 0.14f * Smooth(0.25f, 0.85f, (u * u + q * q) * 2.2f);
                output[index] = Pixel(
                    Display(((Blend(luminance, red, saturation) - 0.18f) * 1.08f + 0.18f) * corner),
                    Display(((Blend(luminance, green, saturation) - 0.18f) * 1.08f + 0.18f) * corner),
                    Display(((Blend(luminance, blue, saturation) - 0.18f) * 1.08f + 0.18f) * corner));
            }
        }
        return output;
    }

    static void Fill(Vertex a, Vertex b, Vertex c, int value, int[] pixels, float[] depth)
    {
        float area = Edge(a, b, c.X, c.Y);
        if (Math.Abs(area) < 0.001f) return;
        int left = Math.Max(0, (int)Math.Floor(Math.Min(a.X, Math.Min(b.X, c.X))));
        int right = Math.Min(Width - 1, (int)Math.Ceiling(Math.Max(a.X, Math.Max(b.X, c.X))));
        int top = Math.Max(0, (int)Math.Floor(Math.Min(a.Y, Math.Min(b.Y, c.Y))));
        int bottom = Math.Min(Height - 1, (int)Math.Ceiling(Math.Max(a.Y, Math.Max(b.Y, c.Y))));
        for (int y = top; y <= bottom; y++)
        {
            for (int x = left; x <= right; x++)
            {
                float wa = Edge(b, c, x + 0.5f, y + 0.5f) / area;
                if (wa < 0) continue;
                float wb = Edge(c, a, x + 0.5f, y + 0.5f) / area;
                float wc = 1f - wa - wb;
                if (wb < 0 || wc < 0) continue;
                float z = wa * a.Z + wb * b.Z + wc * c.Z;
                int index = y * Width + x;
                if (z <= depth[index]) continue;
                depth[index] = z;
                pixels[index] = value;
            }
        }
    }

    public static void Sheet(string folder, string[] keys)
    {
        const int Columns = 5, CellWidth = 320, CellHeight = 207;
        using (var sheet = new Bitmap(Columns * CellWidth, ((keys.Length + Columns - 1) / Columns) * CellHeight))
        using (var graphics = Graphics.FromImage(sheet))
        using (var font = new Font("Segoe UI", 12, FontStyle.Bold))
        {
            graphics.Clear(Color.FromArgb(24, 22, 27));
            for (int i = 0; i < keys.Length; i++)
            {
                int x = (i % Columns) * CellWidth;
                int y = (i / Columns) * CellHeight;
                using (var image = Image.FromFile(Path.Combine(folder, keys[i] + ".png")))
                    graphics.DrawImage(image, x + 4, y + 4, 312, 176);
                graphics.DrawString(keys[i], font, Brushes.White, x + 7, y + 181);
            }
            sheet.Save(Path.Combine(folder, "contact-sheet.png"), ImageFormat.Png);
        }
    }
}
