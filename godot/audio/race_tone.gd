extends RefCounted
## Original synthesized gate cue and optional race underscore.

const RATE := 22050
const BEAT := 0.5


static func beep() -> AudioStreamWAV:
	var data := PackedByteArray()
	var count := int(0.16 * RATE)
	data.resize(count * 2)
	for i in count:
		var t := float(i) / RATE
		var fade := minf(t * 220.0, 1.0) * pow(1.0 - float(i) / count, 1.5)
		data.encode_s16(i * 2, roundi(sin(TAU * 440.0 * t) * fade * 24000.0))
	return wave(data)


static func score() -> AudioStreamWAV:
	var data := PackedByteArray()
	var count := int(RATE * BEAT * 32)
	data.resize(count * 2)
	var chords := [50, 46, 53, 48, 50, 46, 43, 45]
	var motif := [0, 7, 12, 7, 3, 7, 12, 15]
	for i in count:
		var t := float(i) / RATE
		var beat := floori(t / BEAT)
		var pulse := fmod(t, BEAT)
		var subdivision := fmod(t, BEAT / 2.0)
		var root: int = chords[beat / 4]
		var low := hz(root - 12)
		var note := hz(root + int(motif[floori(t / (BEAT / 2.0)) % motif.size()]))
		var bass := sin(TAU * low * pulse) * exp(-5.0 * pulse) * minf(pulse * 100.0, 1.0)
		var brass := (sin(TAU * note * subdivision) + 0.36 * sin(TAU * note * 2.0 * subdivision))
		brass *= exp(-13.0 * subdivision) * minf(subdivision * 95.0, 1.0)
		var drum := sin(TAU * (48.0 * pulse + 5.0 * (1.0 - exp(-24.0 * pulse)))) * exp(-25.0 * pulse)
		var downbeat := 0.32 if beat % 2 == 0 else 0.12
		data.encode_s16(i * 2, roundi((bass * 0.31 + brass * 0.21 + drum * downbeat) * 29000.0))
	var stream := wave(data)
	stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
	stream.loop_end = count
	return stream


static func rockfall(crash: bool) -> AudioStreamWAV:
	var random := RandomNumberGenerator.new()
	random.seed = 48103
	var count := int(RATE * (1.75 if crash else 2.0))
	var data := PackedByteArray()
	data.resize(count * 2)
	var gravel := 0.0
	var bass := 0.0
	for i in count:
		var t := float(i) / RATE
		var noise := random.randf_range(-1.0, 1.0)
		gravel = lerpf(gravel, noise, 0.18)
		bass = lerpf(bass, noise, 0.019)
		var body := sin(TAU * 43.0 * t) * 0.22 + sin(TAU * 67.0 * t) * 0.12 + bass * 2.0
		var sample: float
		if crash:
			var impact := exp(-9.0 * t)
			var scatter := exp(-5.6 * absf(t - 0.53)) * 0.30 + exp(-8.0 * absf(t - 0.78)) * 0.26
			sample = (body * (impact + scatter) + gravel * (impact * 0.58 + scatter * 1.8) +
				noise * exp(-38.0 * t) * 0.48) * smoothstep(0.0, 0.012, t) * (1.0 - smoothstep(1.35, 1.75, t))
		else:
			var pulse := 0.69 + 0.15 * sin(TAU * t * 2.5) + 0.16 * sin(TAU * t * 4.0)
			sample = (body + gravel * 0.16) * pulse * smoothstep(0.0, 0.075, t) * (1.0 - smoothstep(1.92, 2.0, t))
		data.encode_s16(i * 2, roundi(clampf(sample, -1.0, 1.0) * 31000.0))
	var stream := wave(data)
	if not crash:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_end = count
	return stream


static func hz(note: int) -> float:
	return 440.0 * pow(2.0, (float(note) - 69.0) / 12.0)


static func wave(data: PackedByteArray) -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = RATE
	stream.data = data
	return stream
