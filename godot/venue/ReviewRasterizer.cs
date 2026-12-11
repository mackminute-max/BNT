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
        public Vertex Project()
        {
            return new Vertex(Width * 0.5f + Focal * X / Z, Height * 0.5f - Focal * Y / Z, 1f / Z);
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
                    if (a.Z >= Near) clipped[n++] = a.Project();
                    if ((a.Z >= Near) != (c.Z >= Near)) clipped[n++] = IntersectNear(a, c).Project();
                }
                float mean = (triangle[0].Z + triangle[1].Z + triangle[2].Z) / 3f;
                float fog = 1f - (float)Math.Exp(-0.0015f * Math.Max(0f, mean));
                int color = Pixel(Blend(r, haze.R / 255f, fog), Blend(g, haze.G / 255f, fog), Blend(b, haze.B / 255f, fog));
                for (int i = 1; i + 1 < n; i++) Fill(clipped[0], clipped[i], clipped[i + 1], color, pixels, depth);
            }
        }
        using (var bitmap = new Bitmap(Width, Height, PixelFormat.Format32bppArgb))
        {
            var region = new Rectangle(0, 0, Width, Height);
            var data = bitmap.LockBits(region, ImageLockMode.WriteOnly, bitmap.PixelFormat);
            Marshal.Copy(pixels, 0, data.Scan0, pixels.Length);
            bitmap.UnlockBits(data);
            bitmap.Save(destination, ImageFormat.Png);
        }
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
