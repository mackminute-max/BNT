extends Resource
## Landmarks are in the centered source mesh, normalized to 2.04 m.

@export var label := ""
@export var ancestry_ids: PackedStringArray
@export var scene: PackedScene
@export var atlas: Texture2D
@export_enum("Natural", "Coat", "Orc", "Zarashi") var dye := 0
@export var shoulder := Vector3(.245, 1.51, -.035)
@export var elbow := Vector3(.49, 1.49, -.039)
@export var wrist := Vector3(.69, 1.47, -.018)
@export var fingers := Vector3(.81, 1.47, -.018)
@export var hip := Vector3(.126, 1.015, 0)
@export var knee := Vector3(.17, .55, .015)
@export var ankle := Vector3(.189, .13, -.025)
@export var toe := Vector3(.189, .065, .14)
@export var spine := Vector3(0, 1.14, 0)
@export var chest := Vector3(0, 1.42, 0)
@export var neck := Vector3(0, 1.65, 0)
@export var head := Vector3(0, 1.76, .012)
@export var head_top := Vector3(0, 2.04, .012)
@export var width := 1.0
@export var body_scale := Vector3.ONE

static var ancestry_fits: Dictionary = {}
static var catalog_loaded := false


static func for_ancestry(id: String) -> Resource:
	if not catalog_loaded:
		catalog_loaded = true
		var paths := ResourceLoader.list_directory("res://driver_fits")
		paths.sort()
		for path in paths:
			if path.ends_with(".tres"):
				var fit: Resource = load("res://driver_fits/" + path)
				for ancestry in fit.ancestry_ids:
					ancestry_fits[ancestry] = fit
	return ancestry_fits.get(id)
