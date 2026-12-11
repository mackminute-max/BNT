extends RefCounted
## Preview and verification use the same inputs as the race rig.

const Pose := preload("res://driver_pose.gd")
const ACTIONS := [
	["Driving", "drive", 1.2, .35], ["Steering lean", "steer", 1.3, .8],
	["Skid", "skid", 1.3, .8], ["Brake", "brake", 1.3, .8], ["Countdown", "gate", 1.7, .8],
	["Sword forehand", "sword_fore", .75, .228], ["Sword backhand", "sword_back", .75, .228],
	["Mace forehand", "mace_fore", .75, .228], ["Mace backhand", "mace_back", .75, .228],
	["Javelin aim", "javelin_aim", 1.0, .6], ["Javelin throw", "javelin_shot", .95, .34],
	["Crossbow aim", "crossbow_aim", 1.0, .6], ["Crossbow shot", "crossbow_shot", .8, .12],
	["Crossbow reload", "crossbow_reload", 1.9, .75],
	["Lance raised", "lance_up", 1.0, .65], ["Lance couched", "lance_down", 1.2, .75],
	["Off-hand reins", "reins", 1.0, .6], ["Whip and lash", "whip", 1.65, .21],
	["Side hit", "hit", .9, .26], ["Wall hit", "wall", .9, .26], ["Duck", "duck", 1.0, .25],
	["Brace", "brace", .8, .22], ["Start surge", "surge", 1.65, .46], ["Wreck shock", "shock", 1.55, .4],
	["Hurt slouch", "hurt", 1.8, 1.4], ["Nerve fear", "fear", 1.8, 1.33],
	["Rival fist", "fist", 1.65, .55], ["Rival beckon", "beckon", 1.65, .53],
	["Rival salute", "salute", 1.55, .6], ["Rival roar", "roar", 1.85, .6],
	["Ability shout", "ability", 1.25, .52], ["Drink", "drink", 1.55, .72],
	["Throw flask", "throw", 1.2, .55], ["Hammer", "hammer", 1.95, .57],
	["First place", "win", 1.6, .70], ["Second / third", "podium", 1.6, .70],
	["Losing slump", "loss", 1.6, .85], ["Wrecked", "wreck", 1.6, .85],
]


static func start(driver: Node3D, action: String) -> void:
	var side: float = driver.primary_side
	if Pose.ANIM_TIME.has(action):
		driver.event(action, {"side": side, "k": .9, "look": side * 1.25})
	elif action == "wall":
		driver.event("hit", {"wall": true, "k": 1.0})


static func signals_for(driver: Node3D, action: String, elapsed: float, controls: Dictionary) -> Dictionary:
	var side: float = driver.primary_side
	var state := controls.duplicate()
	if elapsed < 0.0:
		action = "drive"
	var weapon: String = state.get("weapon", "")
	match action:
		"steer":
			state.lean = side
		"skid":
			state.lean = side * .65
			state.skid = 1.0
		"brake":
			state.brake = 1.0
		"gate":
			state.mode = "gate"
			state.speed = 0.0
		"sword_fore", "sword_back", "mace_fore", "mace_back":
			weapon = action.get_slice("_", 0)
			if elapsed < Pose.SWING_TIME:
				state.swing = {"time": elapsed / Pose.SWING_TIME, "side": -side if action.ends_with("back") else side}
		"javelin_aim", "crossbow_aim":
			weapon = action.get_slice("_", 0)
			state.aim = side
		"javelin_shot", "crossbow_shot":
			weapon = action.get_slice("_", 0)
			state.shot_side = side
			if elapsed < Pose.SHOT_TIME:
				state.shot = elapsed
		"crossbow_reload":
			weapon = "crossbow"
			state.reload = minf(1.0, elapsed / Pose.RELOAD_TIME)
		"lance_up", "lance_down":
			weapon = "lance"
			state.lance = smoothstep(0.0, .36, elapsed) if action == "lance_down" else 0.0
			state.lance_side = side
		"reins":
			weapon = ""
		"whip":
			state.whip = true
		"hurt":
			state.hurt = 1.0
		"fear":
			state.fear = 1.0
		"win", "podium", "loss":
			state.mode = "done"
			state.place = {"win": 1, "podium": 2, "loss": 5}[action]
			state.done_time = elapsed
		"wreck":
			state.mode = "wreck"
	state.weapon = weapon
	return state
