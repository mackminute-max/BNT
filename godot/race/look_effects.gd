extends MeshInstance3D

const Settings := preload("res://race/visual_settings.gd")

var paint := ShaderMaterial.new()


func _init() -> void:
	name = "Look Effects"
	var screen := QuadMesh.new()
	screen.size = Vector2(2.0, 2.0)
	paint.shader = preload("res://race/look_effects.gdshader")
	paint.render_priority = -100
	screen.material = paint
	mesh = screen
	extra_cull_margin = 16384.0
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	set_enabled(Settings.look_effects())


func set_enabled(enabled: bool) -> void:
	visible = enabled


func mood(grade: Dictionary, fog_end: float) -> void:
	paint.set_shader_parameter("ink_far", fog_end * 0.85)
	paint.set_shader_parameter("gain", Color(grade.get("gain", "#ffffff")))
	paint.set_shader_parameter("saturation", 1.28 * float(grade.get("sat", 1.0)))
	paint.set_shader_parameter("brightness", 1.02 * float(grade.get("bright", 1.0)))
