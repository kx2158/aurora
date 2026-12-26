/**
 * The Neon guide: plain steps for setting things up and for turning things on and off without leaving VRChat.
 * Pure data (no Vue, no app imports) so the page and its test share it. Each section has an id, a title, a short
 * "what is it" line and a list of steps. A step with `vr: true` is one you can do from inside VR.
 */
export const GUIDE_SECTIONS = [
    {
        id: 'start',
        icon: 'home',
        title: 'Start here',
        about: 'Neon runs on your PC next to VRChat and SteamVR. Most things can be switched on and off from the SteamVR dashboard, so you never have to take the headset off.',
        steps: [
            'Start Neon first, then SteamVR, then VRChat. Neon connects to SteamVR on its own once it is up.',
            'In VRChat, turn on OSC (action menu, Options, OSC, Enabled). The chatbox, speech to text and avatar height all need it.',
            'In VR, open the SteamVR dashboard (the system button). Neon has its own panel there with three tabs: Mic and chat, Play space, Timers and VRChat. That panel is your remote control for everything below.',
            'Your wrist: the watch shows on your right wrist when you look at it. The Neon menu opens on your left wrist with the Y button.',
            'Wrist menu in the sidebar: pick the clock face and put your own menu together. Look in the sidebar: the colours of everything, light or dark, and how much moves.',
            'Batteries show on the watch on their own: headset, controllers and trackers (green from 40%, amber from 20, red under 20). The Batteries button on the left wrist menu opens the full list. You can switch this off in Wrist menu. The friend request count only shows on the watch when the friend request watcher is on.'
        ]
    },
    {
        id: 'dashboard',
        icon: 'dashboard',
        title: 'The SteamVR dashboard',
        about: 'The panel inside SteamVR. Click with the laser of either controller.',
        steps: [
            'Mic and chat: mic mixer (on, music, mute, volume, music source) and chatbox (on/off, speech to text, request panel, status, BRB, clear, AFK tag, song line).',
            'Play space: space drag on/off, reset, save the space, which hand drags, your avatar height, beeps.',
            'Timers and VRChat: 5, 15, 30 minutes and 1 hour, stop an alarm, close VRChat.',
            'The Close VRChat button needs two taps on purpose. Tap once, then again to confirm.'
        ],
        vr: true
    },
    {
        id: 'wrist',
        icon: 'sidebar',
        title: 'Wrist menu, watch and HUD',
        about: 'Quick buttons on your wrists while you play.',
        steps: [
            'Press Y on the left controller to open or close the menu, then click it with the laser of your other hand.',
            'Hold A/X (or grip on Vive) to see the watch on your right wrist: time, frame rate and the pulse graph. Under 30 FPS the number turns red.',
            'The menu and the watch have separate looks. Pick each one under Wrist menu in the sidebar. The cute faces (pet, cloud, charm) are watch only.',
            'If clicks land in the wrong place, use Pointer calibration under Wrist menu and try the options one by one.',
            'Colours: pick them under Look in the sidebar. The wrist menu, the watch and the dashboard follow. The classic wrist menus have their own colours, under Wrist menu.'
        ],
        vr: true
    },
    {
        id: 'drag',
        icon: 'arrow',
        title: 'Space drag',
        about: 'Grab the air with a controller and pull your whole play space around. It is OFF by default because it moves things.',
        steps: [
            'It does not work together with OpenVR Advanced Settings (OVR). If OVR is running, leave space drag off, or close OVR first.',
            'Turn it on in Play space in the sidebar, or with the Space drag button on the Space tab of the SteamVR dashboard. You can switch it off the same way in VR.',
            'First time only: SteamVR needs a grab button for it. In Play space press Open SteamVR controller bindings, pick Neon Space Drag and keep the default.',
            'Hold the grip on your left controller and pull. Put your hand where you want to start, grab, then pull towards you. Let go to stop.',
            'Double grab (optional): press grab, let go, press again and hold. A stray single press then does nothing.',
            'Set as base: stand how you want your play space, press Set as base. Reset space then always puts you back there.',
            'If it ever moves you when you did not want it, switch it off from the dashboard, then press Reset space.'
        ],
        vr: true
    },
    {
        id: 'speech',
        icon: 'mic',
        title: 'Speech to text',
        about: 'You talk, it becomes text on your PC and goes into the VRChat chatbox. Nothing is sent anywhere.',
        steps: [
            'Open Speech to text in the sidebar, under Live.',
            'First time: press Download. It is one time, about 670 MB.',
            'Microphone: by default Neon picks it for you. In VR it uses the Steam Streaming Microphone, on desktop the Windows default. Switch that off to always use the one you pick.',
            'Pick your microphone, then press Talk. It keeps listening and sends each sentence when you pause, until you press it again.',
            'In VR: the Speech button on the left wrist menu, or on the Main tab of the dashboard, does the same.',
            'Optional: play the VRChat message sound when a line is sent. VRChat must have its chatbox message sound turned on.',
            'English only? Pick the English only model, it never guesses another language.'
        ],
        vr: true
    },
    {
        id: 'chatbox',
        icon: 'chat',
        title: 'Chatbox',
        about: 'Live text above your head: your status pages, the song you play, the world, your time.',
        steps: [
            'Open Chatbox in the sidebar, under Live, and switch it on (or use the Chatbox button in VR).',
            'Give each page TOP or BOTTOM to keep it always visible, or ROTATE to let lines take turns.',
            'Integrations add lines such as the current song, world or friends online. Switch on what you want.',
            'Status hidden/shown, BRB, Clear, AFK tag and Song line are buttons on the Main tab of the dashboard.'
        ],
        vr: true
    },
    {
        id: 'mic',
        icon: 'speaker',
        title: 'Mic mixer',
        about: 'Your voice, cleaned up and mixed with music, sent into VRChat.',
        steps: [
            'One time: install a virtual audio cable (for example VB-Cable). Open Mic in the sidebar and choose the cable under Send to.',
            'In VRChat, choose the cable output (CABLE Output) as your microphone.',
            'In VR: Mic mix on/off, Music on/off, Mute, Music volume and Music from are on the Main tab of the dashboard.'
        ],
        vr: true
    },
    {
        id: 'height',
        icon: 'plus',
        title: 'Avatar height',
        about: 'Sets your eye height in VRChat over OSC.',
        steps: [
            'Open Play space in the sidebar and use the height card, or use the slider on the Space tab of the SteamVR dashboard.',
            'It needs OSC on in VRChat. Some worlds block scaling.',
            'You can set it automatically every time you enter an instance.'
        ],
        vr: true
    },
    {
        id: 'requests',
        icon: 'heart',
        title: 'Friend request alerts',
        about: 'A small panel in the corner of your view when someone sends you a friend request. Both parts are off by default.',
        steps: [
            'Watcher: switch it on under Wrist menu. It checks for new requests.',
            'HUD: the panel only appears while the watcher is on. Pick how it looks (there are several designs with previews).',
            'The Request panel button on the Main tab of the dashboard turns the HUD on and off from VR.'
        ],
        vr: true
    },
    {
        id: 'more',
        icon: 'puzzle',
        title: 'The rest',
        about: 'Smaller things worth knowing about.',
        steps: [
            'Automations: background helpers, such as a status that follows people you care about, an instance watch list and invites.',
            'Modules: small plug-ins. Copy the starter prompt, paste it into any AI, add your idea, and install the one file it writes.',
            'Stealth mode (Tools): hides your status text, bio, banner, groups and badges. Turning it off puts everything back.',
            'Quick panel: a hotkey shows a small panel over VRChat with your mic, timers and chatbox (windowed or borderless, not exclusive fullscreen). Set the hotkey in Settings, Neon tab.',
            'Stuck? Switch the feature off and on again, restart SteamVR, then restart Neon.'
        ]
    }
];

/** Sections or steps that contain the text (any case), for the search box. Empty text returns everything. */
export function searchGuide(text) {
    const q = String(text || '').trim().toLowerCase();
    if (!q) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.map((s) => {
        const head = `${s.title} ${s.about}`.toLowerCase().includes(q);
        const steps = head ? s.steps : s.steps.filter((x) => x.toLowerCase().includes(q));
        return steps.length ? { ...s, steps } : null;
    }).filter(Boolean);
}
