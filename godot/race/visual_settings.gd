extends RefCounted

const PATH := "user://race_volumes.cfg"


static func look_effects() -> bool:
	return _read("look_effects", true)


static func medium_detail() -> bool:
	return _read("medium_detail", false)


static func _read(key: String, fallback: bool) -> bool:
	var file := ConfigFile.new()
	file.load(PATH)
	return bool(file.get_value("visual", key, fallback))


static func save(key: String, enabled: bool) -> void:
	var file := ConfigFile.new()
	file.load(PATH)
	file.set_value("visual", key, enabled)
	file.save(PATH)
