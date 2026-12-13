class_name TrackSettings
extends Resource

@export_range(0.5, 8.0) var verge_width := 2.8
@export_range(6.0, 60.0) var blend_distance := 24.0
@export_range(0.2, 4.0) var skirt_depth := 0.65
@export_range(0.0, 3.0) var noise_height := 0.56
@export_range(2.0, 8.0) var ground_step := 4.0
@export var margin := 220.0
@export var natural_height := NAN
@export var road_clearance := 0.055
@export var bridge_headroom := 4.0
@export var deck_depth := 0.8
@export var footbridge_clearance := 5.6
@export var rail_height := 0.83
@export var post_spacing := 10.0
var ground_material: Material
var verge_material: Material
var road_materials: Dictionary
var rail_material: Material
var venue_key := ""
var snowy_dirt := false
