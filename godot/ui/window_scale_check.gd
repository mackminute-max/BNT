extends SceneTree
## Run on Windows with WebView2 using --script res://ui/window_scale_check.gd.

const Shell = preload("res://shell.tscn")
const RaceUI = preload("res://ui/race_ui.gd")
var page_size := Vector2.ZERO


class HeadlessWebView extends Control:
	var full_window_size := false

	func resize() -> void:
		pass


func _initialize() -> void:
	call_deferred("check")


func check() -> void:
	var headless := DisplayServer.get_name() == "headless"
	if not headless and not ClassDB.class_exists("WebView"):
		push_error("Native window scale check needs the WebView plugin.")
		quit(1)
		return
	root.mode = Window.MODE_WINDOWED
	var shell := Shell.instantiate()
	root.add_child(shell)
	shell.error_panel.hide()
	shell.bar.show()
	var race_ui := RaceUI.new()
	root.add_child(race_ui)
	race_ui.hide()
	var web: Control = HeadlessWebView.new() if headless else ClassDB.instantiate("WebView")
	shell.web = web
	shell.configure_stable_view()
	if not headless:
		web.set("incognito", true)
		web.set("url", "")
		web.set("html", "<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'>")
		web.connect("ipc_message", read_page_size)
	shell.add_child(web)
	# Resize once while management is visible and once while a race would cover it.
	var sizes := [Vector2i(1280, 720), Vector2i(1024, 768)]
	for index in sizes.size():
		var target: Vector2i = sizes[index]
		if index > 0:
			web.hide()
		root.size = target
		await process_frame
		await process_frame
		if not web.visible:
			shell.show_stable_view()
		var canvas := root.get_stretch_transform()
		var client := Rect2(Vector2.ZERO, Vector2(root.size))
		var footer_y: float = (canvas * shell.bar.position).y
		var expected := Vector2(client.size.x, roundf(footer_y))
		var geometry_ok: bool = root.size == target and (canvas * shell.get_rect()).is_equal_approx(client) \
			and (canvas * race_ui.hud.get_rect()).is_equal_approx(client) \
			and (canvas * race_ui.modal.get_rect()).is_equal_approx(client) \
			and web.size.is_equal_approx(expected)
		if not geometry_ok:
			push_error("Window %s, logical shell %s, logical HUD %s, logical menu %s, WebView %s (expected %s)." % [
				root.size, shell.get_rect(), race_ui.hud.get_rect(), race_ui.modal.get_rect(), web.size, expected])
			quit(1)
			return
		if headless:
			print("Window %s, Godot UI %s, WebView stand-in %s" % [root.size, client.size, web.size])
			continue
		page_size = Vector2.ZERO
		for attempt in range(80):
			web.call("eval", "window.ipc.postMessage(JSON.stringify([innerWidth * devicePixelRatio, innerHeight * devicePixelRatio]))")
			await create_timer(0.1).timeout
			if page_size.distance_to(expected) <= 2.0:
				break
		print("Window %s, expected WebView %s, measured WebView %s" % [root.size, expected, page_size])
		if page_size.distance_to(expected) > 2.0:
			push_error("Native WebView bounds did not match.")
			quit(1)
			return
	quit()


func read_page_size(message: String) -> void:
	var dimensions: Variant = JSON.parse_string(message)
	if dimensions is Array and dimensions.size() == 2:
		page_size = Vector2(float(dimensions[0]), float(dimensions[1]))
