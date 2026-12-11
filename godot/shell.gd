extends Control
# The WebView hosts the stable while the protocol scene presents the Node race.
# The native WebView draws over Godot at the window's origin. During a Den race
# it occupies only the left rail, with an independent race viewport to its right.

const RaceScene := preload("res://main.tscn")
const BAR_HEIGHT := 56.0
const NIGHT := Color("#1c120b")
const GOLD := Color("#edc681")

var url := ""
var launched_at := 0.0
var web: Control
var race: Node
var race_session := ""
var changing_scene := false
var saving := false
var needs_career := false
var finish_timer: Timer
var headless_crash_check := false
var last_config: Dictionary = {}
var bar := HBoxContainer.new()
var hint := Label.new()
var pad_button := Button.new()
var quit_button := Button.new()
var curtain := ColorRect.new()
var message := Label.new()
var backdrop := ColorRect.new()
var pad_in_page := true
var view_held := false
var health := HTTPRequest.new()
var host_id := ""
var misses := 0
var host_problem := false
var page_deadline := 0
var quit_deadline := 0
var quit_anyway := false
var supervisor: StreamPeerTCP
var error_panel := PanelContainer.new()
var error_label := Label.new()
var retry_button := Button.new()
var error_quit := Button.new()
var shell_check := false
var check_cycles := 0
var check_pid := -1
var den_view: SubViewportContainer
var den_viewport: SubViewport
var den_active := false
var den_leaving := false


func _ready() -> void:
	for argument in OS.get_cmdline_user_args():
		if argument.begins_with("--shell-url="):
			url = argument.get_slice("=", 1)
		if argument.begins_with("--shell-started="):
			launched_at = float(argument.get_slice("=", 1)) / 1000.0
	stamp("Godot shell running")
	get_tree().auto_accept_quit = false
	add_stick_navigation()
	var watch_port := int(OS.get_environment("BNT_SHELL_WATCH_PORT"))
	if watch_port > 0:
		supervisor = StreamPeerTCP.new()
		supervisor.connect_to_host("127.0.0.1", watch_port)
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	backdrop.color = NIGHT
	backdrop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(backdrop)
	message.text = "Opening the stable…"
	message.add_theme_font_size_override("font_size", 40)
	message.add_theme_color_override("font_color", GOLD)
	message.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	message.grow_horizontal = Control.GROW_DIRECTION_BOTH
	add_child(message)
	build_bar()
	get_window().size_changed.connect(resize_stable)
	get_window().dpi_changed.connect(resize_stable)
	var layer := CanvasLayer.new()
	layer.layer = 20
	add_child(layer)
	curtain.color = Color(0, 0, 0, 0)
	curtain.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	curtain.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(curtain)
	finish_timer = Timer.new()
	finish_timer.one_shot = true
	finish_timer.timeout.connect(leave_race)
	add_child(finish_timer)
	build_shell_error()
	add_child(health)
	health.timeout = 1.0
	health.request_completed.connect(on_health)
	headless_crash_check = DisplayServer.get_name() == "headless" and "--crash-check" in OS.get_cmdline_user_args()
	if headless_crash_check:
		web = HeadlessStable.new()
		add_child(web)
		start_race.call_deferred({"session": "crash-check", "raceId": "crash-check", "needsCareer": false,
			"ledger": "", "config": {"kind": "fixture", "opts": {"track": "oval", "autopilot": true}}})
		return
	shell_check = DisplayServer.get_name() == "headless" and "--shell-check" in OS.get_cmdline_user_args()
	var poll := Timer.new()
	poll.wait_time = 0.5
	poll.timeout.connect(poll_host)
	add_child(poll)
	poll.start()
	poll_host()


func add_stick_navigation() -> void:
	for direction in [["ui_left", JOY_AXIS_LEFT_X, -1.0], ["ui_right", JOY_AXIS_LEFT_X, 1.0],
		["ui_up", JOY_AXIS_LEFT_Y, -1.0], ["ui_down", JOY_AXIS_LEFT_Y, 1.0]]:
		var motion := InputEventJoypadMotion.new()
		motion.device = -1
		motion.axis = direction[1]
		motion.axis_value = direction[2]
		if not InputMap.action_has_event(direction[0], motion):
			InputMap.action_add_event(direction[0], motion)


func open_stable() -> void:
	if shell_check:
		if not web:
			web = HeadlessStable.new()
			add_child(web)
		web.show()
		message.hide()
		stamp("Stable stand-in ready")
		return
	if not ClassDB.class_exists("WebView"):
		show_shell_error("The Godot WebView plugin is missing. Restore addons/godot_wry, then retry.")
		return
	page_deadline = Time.get_ticks_msec() + 60000
	if web:
		show_stable_view()
		web.set("url", url + "/?reload=" + str(Time.get_ticks_msec()))
		return
	web = ClassDB.instantiate("WebView")
	configure_stable_view()
	web.set("url", url)
	# Autopilot test runs keep their own saves, so they never advance the player's career.
	var testing := "--seam-autoplay" in OS.get_cmdline_user_args()
	var directory := ProjectSettings.globalize_path("user://webview-test" if testing else "user://webview")
	var legacy := ProjectSettings.globalize_path("res://.local-user/Godot/app_userdata/%s/webview" %
		ProjectSettings.get_setting("application/config/name"))
	if not testing and DirAccess.dir_exists_absolute(legacy) and not DirAccess.dir_exists_absolute(directory):
		directory = legacy
	web.set("data_directory", directory)
	web.set("autoplay", false)
	web.set("devtools", testing)
	web.set("focused_when_created", true)
	web.set("forward_input_events", false)
	web.connect("ipc_message", on_page_message)
	add_child(web)
	resize_stable()


func configure_stable_view() -> void:
	web.set("full_window_size", false)
	web.mouse_filter = Control.MOUSE_FILTER_IGNORE
	resize_stable()


func resize_stable() -> void:
	var window := get_window()
	var rail := 0
	if den_active:
		rail = roundi(clampf(window.size.x * 0.36, minf(320.0, window.size.x * 0.48), 560.0))
		var rail_fraction := float(rail) / maxf(1.0, window.size.x)
		if den_view:
			den_view.anchor_left = rail_fraction
	if not is_instance_valid(web) or not web.has_method("resize"):
		return
	# The bundled WRY takes raw Control.size as physical child-window pixels.
	# Its origin is fixed at (0, 0); only the Godot footer uses canvas units.
	var footer_pixels := roundi(BAR_HEIGHT * window.get_stretch_transform().get_scale().y)
	web.size = Vector2(rail, window.size.y) if den_active else Vector2(window.size.x, maxi(1, window.size.y - footer_pixels))
	web.call("resize")


func show_stable_view() -> void:
	resize_stable()
	web.show()


func poll_host() -> void:
	if supervisor:
		supervisor.poll()
		if supervisor.get_status() in [StreamPeerTCP.STATUS_NONE, StreamPeerTCP.STATUS_ERROR]:
			quit()
			return
	if url.is_empty():
		if not error_panel.visible:
			show_shell_error("Open the stable with Play Blood and Thunder.cmd.")
	elif health.get_http_client_status() == HTTPClient.STATUS_DISCONNECTED:
		health.request(url + "/health")


func on_health(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	var data: Variant = JSON.parse_string(body.get_string_from_utf8()) if result == HTTPRequest.RESULT_SUCCESS and code == 200 else null
	if not data is Dictionary or not data.get("hostId") is String:
		misses += 1
		if misses == 2 and not host_problem:
			host_problem = true
			show_shell_error("The Node management companion stopped responding. It is restarting. Retry, return to the stable, or quit.")
		return
	misses = 0
	if host_id.is_empty() and not host_problem:
		host_id = data.hostId
		open_stable()
	elif host_id != data.hostId:
		host_id = data.hostId
		if not host_problem:
			host_problem = true
			show_shell_error("The Node management companion restarted. Retry or return to the stable to reopen your save.")
	if host_problem and shell_check:
		recover_stable.call_deferred()


func build_shell_error() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 30
	add_child(layer)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(center)
	center.add_child(error_panel)
	var style := StyleBoxFlat.new()
	style.bg_color = NIGHT
	style.border_color = GOLD
	style.set_border_width_all(2)
	style.set_content_margin_all(24.0)
	error_panel.add_theme_stylebox_override("panel", style)
	var column := VBoxContainer.new()
	column.custom_minimum_size.x = 720
	column.add_theme_constant_override("separation", 18)
	error_panel.add_child(column)
	error_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	error_label.add_theme_font_size_override("font_size", 24)
	column.add_child(error_label)
	var buttons := HBoxContainer.new()
	column.add_child(buttons)
	retry_button.text = "Retry"
	retry_button.pressed.connect(recover_stable)
	var stable := Button.new()
	stable.text = "Return to stable"
	stable.pressed.connect(recover_stable)
	error_quit.text = "Quit"
	error_quit.pressed.connect(request_quit)
	for button in [retry_button, stable, error_quit]:
		button.custom_minimum_size = Vector2(165, 44)
		buttons.add_child(button)
	error_panel.hide()


func show_shell_error(reason: String) -> void:
	page_deadline = 0
	finish_timer.stop()
	if web:
		web.call("focus_parent")
		web.hide()
	if race:
		race.client.stop()
		race.process_mode = Node.PROCESS_MODE_DISABLED
	bar.hide()
	error_label.text = reason
	error_panel.show()
	retry_button.grab_focus()
	stamp("error panel visible: " + reason)


func recover_stable() -> void:
	if not error_panel.visible or changing_scene:
		return
	if misses > 0 or host_id.is_empty():
		error_label.text = "The Node management companion is still starting. Try again in a moment, or quit."
		return
	if race:
		race.queue_free()
		race = null
	_clear_den_view()
	saving = false
	host_problem = false
	backdrop.show()
	bar.show()
	curtain.color.a = 0.0
	quit_anyway = false
	error_quit.text = "Quit"
	error_panel.hide()
	open_stable()
	if shell_check:
		stamp("Management companion recovered")
		start_check_race.call_deferred()


func request_quit() -> void:
	if quit_deadline > 0:
		return
	if not web or quit_anyway or headless_crash_check or shell_check:
		quit()
		return
	quit_deadline = Time.get_ticks_msec() + 15000
	web.call("eval", "window.__bntSeam?.quit()")


func quit_save_failed(reason: String) -> void:
	quit_deadline = 0
	show_shell_error(reason + " Retry to reopen the stable, or choose Quit anyway. The WebView retains its local data.")
	quit_anyway = true
	error_quit.text = "Quit anyway"


func quit() -> void:
	if race:
		race.client.stop()
	get_tree().quit()


func build_bar() -> void:
	bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bar.offset_top = -BAR_HEIGHT
	bar.offset_left = 16
	bar.offset_right = -16
	bar.add_theme_constant_override("separation", 16)
	add_child(bar)
	hint.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hint.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hint.add_theme_font_size_override("font_size", 22)
	hint.add_theme_color_override("font_color", GOLD)
	bar.add_child(hint)
	pad_button.text = "Back to the stable"
	pad_button.pressed.connect(give_pad_to_page)
	bar.add_child(pad_button)
	quit_button.text = "Quit"
	quit_button.pressed.connect(request_quit)
	bar.add_child(quit_button)
	for button in [pad_button, quit_button]:
		button.custom_minimum_size = Vector2(240, 44)
		button.add_theme_font_size_override("font_size", 20)
	set_bar_state(true)


func set_bar_state(in_page: bool) -> void:
	pad_in_page = in_page
	for button in [pad_button, quit_button]:
		button.focus_mode = Control.FOCUS_NONE if in_page else Control.FOCUS_ALL
	hint.text = "Controller: stable screens   •   View button switches to the game bar" if in_page \
		else "Controller: game bar   •   D-pad to choose, A to press, View to go back"


func give_pad_to_godot() -> void:
	if race or not web or error_panel.visible:
		return
	web.call("eval", "window.__bntSeam?.setPadOwner(true)")
	web.call("focus_parent")
	set_bar_state(false)
	pad_button.grab_focus()
	stamp("controller -> Godot")


func give_pad_to_page() -> void:
	if race or not web or error_panel.visible:
		return
	set_bar_state(true)
	get_viewport().gui_release_focus()
	web.call("focus")
	web.call("eval", "window.__bntSeam?.setPadOwner(false)")
	stamp("controller -> web page")


func _notification(what: int) -> void:
	# Windows hands focus back to the game window after alt-tab, not to the webview.
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		request_quit()
	if what == NOTIFICATION_APPLICATION_FOCUS_IN and web and web.visible and not race and pad_in_page:
		web.call_deferred("focus")


func _process(_delta: float) -> void:
	var pads := Input.get_connected_joypads()
	var view := not pads.is_empty() and Input.is_joy_button_pressed(pads[0], JOY_BUTTON_BACK)
	# The page reports its own View presses; Godot only handles the way back.
	if view and not view_held and not pad_in_page:
		give_pad_to_page()
	view_held = view
	var now := Time.get_ticks_msec()
	if page_deadline > 0 and now >= page_deadline:
		show_shell_error("The WebView did not load the stable. Check the Microsoft Edge WebView2 Evergreen Runtime, then retry.")
	if quit_deadline > 0 and now >= quit_deadline:
		quit_save_failed("The WebView did not confirm the desktop save.")
	if shell_check and race and race.client.transport.pid > 0:
		check_pid = race.client.transport.pid


func on_page_message(text: String) -> void:
	var packet: Variant = JSON.parse_string(text)
	if not packet is Dictionary:
		return
	match String(packet.get("type", "")):
		"page-ready":
			page_deadline = 0
			stamp("management screen loaded")
			if not race:
				give_pad_to_page()
		"focus-godot":
			give_pad_to_godot()
		"focus-page":
			give_pad_to_page()
		"race-start":
			start_race(packet)
		"den-control":
			if den_active and race and packet.get("session") == race_session:
				match packet.get("action"):
					"speed": race.set_spectator_speed(int(packet.get("speed", 1)))
					"pause": race.client.pause()
					"camera": race.cycle_spectator_camera()
		"den-leave":
			if den_active and packet.get("session") == race_session:
				den_leaving = true
				leave_race()
		"race-saving":
			if race and packet.get("session") == race_session:
				saving = true
		"race-saved":
			if race and packet.get("session") == race_session:
				saving = false
				race.mark_saved()
				finish_timer.start(8.0)
				stamp("official result saved by management")
		"race-failed":
			if race and packet.get("session") == race_session:
				saving = false
				race.show_error(String(packet.get("message", "The management race host failed.")))
			elif not race:
				stamp(String(packet.get("message", "The management race host failed.")))
		"storage-failed":
			show_shell_error(String(packet.get("message", "The stable could not restore its save.")))
		"quit-ready":
			if quit_deadline > 0:
				quit()
		"quit-save-failed":
			if quit_deadline > 0:
				quit_save_failed(String(packet.get("message", "The desktop save could not be written.")))


func fade(alpha: float) -> void:
	var tween := create_tween()
	tween.tween_property(curtain, "color:a", alpha, 0.35)
	await tween.finished


func start_race(packet: Dictionary) -> void:
	if race or changing_scene or error_panel.visible or not packet.get("config") is Dictionary:
		return
	changing_scene = true
	last_config = packet.config
	den_active = bool(last_config.get("spectator", false))
	den_leaving = false
	race_session = String(packet.session)
	needs_career = bool(packet.needsCareer)
	set_bar_state(true)
	curtain.color.a = 1.0
	if not den_active:
		web.call("eval", "window.__bntSeam?.setPadOwner(true)")
		web.hide()
		web.call("focus_parent")
	message.hide()
	backdrop.hide()
	bar.hide()
	await get_tree().process_frame
	await get_tree().process_frame
	if error_panel.visible:
		changing_scene = false
		return
	race = RaceScene.instantiate()
	race.config = last_config
	race.race_id = String(packet.raceId)
	race.seed_value = int(packet.get("seed", 0))
	race.spectator_follow = packet.get("follow")
	race.ledger_dir = String(packet.ledger)
	race.embedded = true
	race.autoplay = shell_check
	race.leave_requested.connect(leave_race)
	race.quit_requested.connect(request_quit)
	race.ledger_ready.connect(on_ledger_ready)
	if den_active:
		den_view = SubViewportContainer.new()
		den_view.stretch = true
		den_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		den_viewport = SubViewport.new()
		den_viewport.world_3d = World3D.new()
		den_viewport.audio_listener_enable_3d = true
		add_child(den_view)
		den_view.add_child(den_viewport)
		resize_stable()
		race.spectator_view.connect(on_den_view)
		den_viewport.add_child(race)
	else:
		add_child(race)
	if shell_check:
		race._headless_fast = true
		Engine.max_fps = 0
	stamp("protocol race scene opened")
	await fade(0.0)
	changing_scene = false
	if den_leaving:
		leave_race()


func on_den_view(view: Dictionary) -> void:
	if den_active and web:
		view.session = race_session
		web.call("eval", "window.__bntSeam?.denFrame(%s)" % JSON.stringify(view))


func _clear_den_view() -> void:
	if is_instance_valid(den_view):
		den_view.queue_free()
	den_view = null
	den_viewport = null
	den_active = false


func on_ledger_ready(_digest: String) -> void:
	if not race:
		return
	if needs_career:
		race.retry_action = _retry_delivery
	elif race.client.practice and last_config.kind == "career":
		race.retry_action = _deliver_practice
		_deliver_practice()
	else:
		race.mark_saved()
		finish_timer.start(0.1 if shell_check else 8.0)


func _retry_delivery() -> void:
	if race:
		race.hide_error()
		web.call("eval", "window.__bntSeam.retry()")


func _deliver_practice() -> void:
	if race:
		race.hide_error()
		var payload := JSON.stringify({"session": race_session, "outcome": race.client.result.outcome})
		web.call("eval", "window.__bntSeam.practice(%s)" % payload)


func leave_race() -> void:
	if not race or changing_scene or saving:
		return
	changing_scene = true
	finish_timer.stop()
	var saved: bool = race.result_saved
	var arcade: bool = last_config.get("kind") == "arcadeMode"
	await fade(1.0)
	var leaving := race
	race = null
	leaving.queue_free()
	await leaving.tree_exited
	var was_den := den_active
	_clear_den_view()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Engine.max_fps = 60
	backdrop.show()
	if not error_panel.visible:
		bar.show()
		show_stable_view()
		if was_den:
			web.call("eval", "window.__bntSeam.leaveDen(%s)" % JSON.stringify(race_session))
		else:
			web.call("eval", "window.__bntSeam.resume(%s, %s)" % [str(saved), str(arcade)])
		give_pad_to_page()
	curtain.color.a = 0.0
	changing_scene = false
	stamp("back at the stable")
	if headless_crash_check:
		get_tree().quit(int(not web.visible or race != null))
	if shell_check:
		if not saved or check_pid <= 0 or OS.is_process_running(check_pid):
			get_tree().quit(1)
			return
		stamp("Race cycle complete; race companion PID %d exited" % check_pid)
		check_cycles += 1
		if check_cycles == 2:
			quit()
		else:
			start_check_race.call_deferred()


func start_check_race() -> void:
	check_pid = -1
	var id := "shell-check-%d" % check_cycles
	start_race({"session": id, "raceId": id, "needsCareer": false, "ledger": "",
		"config": {"kind": "fixture", "opts": {"track": "oval", "autopilot": true}}})


# Exercises the same shell transition when the native WebView cannot load headlessly.
class HeadlessStable extends Control:
	func focus_parent() -> void:
		pass

	func focus() -> void:
		pass

	func eval(_script: String) -> void:
		pass


func stamp(text: String) -> void:
	var since := Time.get_unix_time_from_system() - launched_at if launched_at > 0 else Time.get_ticks_msec() / 1000.0
	print("%.2fs shell: %s" % [since, text])

