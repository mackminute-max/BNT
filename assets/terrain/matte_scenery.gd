@tool
extends Node3D

@export var painted_material: StandardMaterial3D


func _ready() -> void:
	for node in $Model.find_children("*", "MeshInstance3D", true, false):
		var mesh := node as MeshInstance3D
		mesh.material_override = painted_material
