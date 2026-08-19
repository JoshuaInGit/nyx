import { useEffect, useRef, useState } from 'react';
import {
  getProfile,
  uploadProfileImage,
  getProfileImageUrl,
  uploadGalleryImage,
  getGalleryPosts,
  getGalleryImage,
  deleteGalleryImage,
  getPersonalRecords,
  createPersonalRecord,
  deletePersonalRecord,
  sendHeartbeat,
  type PersonalRecord,
} from '../api/profile';
import {
  createWorkout,
  updateWorkout,
  createExercise,
  updateExercise,
  getWorkouts,
  deleteExercise,
  deleteWorkout,
  createWorkoutSession,
  createSet,
  updateSet,
  deleteSet,
} from '../api/workout';
import { logout, refresh } from '../api/auth';
import {
  sendFriendRequest,
  getPendingRequests,
  getPendingRequestCount,
  acceptFriendRequest,
  rejectFriendRequest,
  getFriends,
  removeFriend,
  searchFriends,
  getFriendProfile,
  type FriendResult,
  type FriendRequest,
} from '../api/friends';
import { searchUsers } from '../api/users';

import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, Users as UsersIcon, Trophy, ChevronLeft } from 'lucide-react';
import icon_add from "../assets/icons/icon_add.png";
import icon_close from "../assets/icons/close.png";
import icon_pause from "../assets/icons/pause.png";
import icon_play from "../assets/icons/play-button-arrowhead.png";
import icon_undo from "../assets/icons/undo.png";
import icon_ellipsis from "../assets/icons/ellipsis.png";
import icon_add_gallery from "../assets/icons/image-gallery.png";
import icon_delete from "../assets/icons/trash-bin.png";
import pr1 from "../assets/pr/pr1.png";
import pr2 from "../assets/pr/pr2.png";
import pr3 from "../assets/pr/pr3.png";
import pr4 from "../assets/pr/pr4.png";
import pr5 from "../assets/pr/pr5.png";
import verified from "../assets/verified/verified.png";




type PopupType =
  | 'profile'
  | 'workout'
  | 'workoutDetail'
  | 'workoutEdit'
  | 'gallery'
  | 'clock'
  | 'friends'
  | 'pr'
  | 'viewProfile'
  | null;

type WorkoutSet = {
  id: number;
  weight: number;
  reps: number;
  sessionId?: number;
  createdAt?: string;
};

type Exercise = {
  id: number;
  name: string;
  sets: WorkoutSet[];
};

type Workout = {
  id: number;
  name: string;
  exercises: Exercise[];
};

type GalleryItem = {
  id: number;
  mimeType: string;
  createdAt: string;
  imageUrl: string;
};

// Read-only shape returned by GET /friends/:userId/profile
type ViewedProfile = {
  id: number;
  username: string;
  displayName: string | null;
  bio: string | null;
  profileImageMimeType: string | null;
  createdAt: string;
  isVerified: boolean;
  isOnline: boolean;
  friendshipId: number;
  prs: {
    id: number;
    exerciseName: string;
    weight: number;
    unit: string;
    reps: number;
    slot: number;
  }[];
  workouts: {
    id: number;
    name: string;
    exercises: { id: number; name: string }[];
  }[];
  galleryPosts: {
    id: number;
    mimeType: string;
    createdAt: string;
  }[];
};

const MAX_WORKOUTS = 7;

// Static badge images shown for showcased PRs -- index 0 -> slot 1
// (pr1), index 1 -> slot 2 (pr2), etc. The backend always keeps a
// user's PR slots contiguous (1..n, no gaps -- see removePr's
// reindexing), so sorting by slot and mapping to this array by index
// is always correct.
const PR_IMAGES = [pr1, pr2, pr3, pr4, pr5];

// How often the frontend pings the backend to say "still here" so
// friends can see this user as online (see sendHeartbeat() in
// api/profile.ts and ONLINE_THRESHOLD_MS in friends.service.ts).
const HEARTBEAT_INTERVAL_MS = 60000;

// The accessToken expires after 1hr (see JwtModule.register in
// auth.module.ts). Refresh it on a timer well before that so a real
// ~3h gym session never gets interrupted by 401s mid-workout. This
// only runs while Profile1 is mounted, so it stops automatically the
// moment the idle-logout (or a manual logout) kicks the user out --
// no separate gating needed.
const TOKEN_REFRESH_INTERVAL_MS = 50 * 60 * 1000; // 50 minutes

// Force-logout after this long with zero real user input (mouse,
// keyboard, touch, scroll -- NOT the heartbeat/polling calls, which
// don't count as "activity"). This is what actually keeps Neon
// scaled to zero when someone walks away with the tab open: once
// logged out, Profile1 unmounts and both the heartbeat and
// pending-request-count intervals stop firing entirely, so an idle
// tab sitting on /login sends nothing to the backend.
const IDLE_LOGOUT_MS = 10 * 60 * 1000; // 10 minutes

// How often the idle check runs. This is a purely local check (just
// comparing timestamps) -- it never touches the network, so a short
// interval here costs nothing.
const IDLE_CHECK_INTERVAL_MS = 15000;

// NOTE: adjust these paths/extensions to match wherever your own
// workout-category art actually lives (e.g. /public/assets/workouts/...).
const WORKOUT_IMAGE_LEG = '/workouts/WORKOUT_IMAGE_LEG.png';
const WORKOUT_IMAGE_BACK = '/workouts/WORKOUT_IMAGE_BACK.png';
const WORKOUT_IMAGE_DEFAULT = '/workouts/image-default.png';
const WORKOUT_IMAGE_LEG2 = '/workouts/leg1.png';
const WORKOUT_IMAGE_LEG3 = '/workouts/leg2.png';
const WORKOUT_IMAGE_PUSH2 = '/workouts/push1.png';
const WORKOUT_IMAGE_PUSH3 = '/workouts/push2.png';
const WORKOUT_IMAGE_ARM2 = '/workouts/arm1.png';
const WORKOUT_IMAGE_UPPER = '/workouts/upper.png';
const WORKOUT_IMAGE_PULL2 = '/workouts/pull1.png';


const LEG_IMAGE_VARIANTS = [
  WORKOUT_IMAGE_LEG,
  WORKOUT_IMAGE_LEG2,
  WORKOUT_IMAGE_LEG3,
];

const PUSH_IMAGE_VARIANTS = [
  WORKOUT_IMAGE_PUSH2,
  WORKOUT_IMAGE_PUSH3,
];

const PULL_IMAGE_VARIANTS = [
  WORKOUT_IMAGE_PULL2,
   WORKOUT_IMAGE_BACK,
];

// Picks a category image based on keywords found in the workout name.
// leg -> leg, push -> push, bicep/arm -> arm, pull -> back (pull
// movements primarily train the back), anything else -> default.
//
// IMPORTANT: this used to pick randomly with Math.random() on every
// render, which meant the picture changed any time the component
// re-rendered (typing in a field, the clock ticking, etc.) and also
// changed again on every page refresh. It's now a pure function of
// the workout's id + name, so a given workout always gets the same
// picture until that workout is deleted and a new one is created
// (new id -> possibly a different variant).
function getWorkoutImageSrc(id: number, name: string): string {
  const lower = name.toLowerCase();

  if (lower.includes('leg') || lower.includes('lower')) {
    return LEG_IMAGE_VARIANTS[
      ((id % LEG_IMAGE_VARIANTS.length) + LEG_IMAGE_VARIANTS.length) %
        LEG_IMAGE_VARIANTS.length
    ];
  }

  if (lower.includes('push') || lower.includes('chest')) {
    return PUSH_IMAGE_VARIANTS[
      ((id % PUSH_IMAGE_VARIANTS.length) + PUSH_IMAGE_VARIANTS.length) %
        PUSH_IMAGE_VARIANTS.length
    ];
  }

  if (lower.includes('bicep') || lower.includes('arm')) {
    return WORKOUT_IMAGE_ARM2;
  }

  if (lower.includes('pull') || lower.includes('back')) {
    return PULL_IMAGE_VARIANTS[
      ((id % PULL_IMAGE_VARIANTS.length) + PULL_IMAGE_VARIANTS.length) %
        PUSH_IMAGE_VARIANTS.length
    ];
  }
  if (lower.includes('upper')) {
    return WORKOUT_IMAGE_UPPER;
  }

  return WORKOUT_IMAGE_DEFAULT;
}

// =========================
// CLOCK / REST TIMER HELPERS
// =========================

const MIN_TIMER_SECONDS = 5;
const SECONDS_IN_MINUTE = 60;
const SECONDS_IN_HOUR = 3600;
const MAX_TIMER_SECONDS = 4 * SECONDS_IN_HOUR; // 4 hours
const TIMER_PRESETS = [30, 60, 90];

function formatClockTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

// Splits a total-seconds duration into hour/minute/second parts so the
// popup can show each as its own independently-scrollable segment.
function secondsToHMS(totalSeconds: number) {
  const clamped = Math.max(0, totalSeconds);
  const hours = Math.floor(clamped / SECONDS_IN_HOUR);
  const minutes = Math.floor((clamped % SECONDS_IN_HOUR) / SECONDS_IN_MINUTE);
  const seconds = clamped % SECONDS_IN_MINUTE;
  return { hours, minutes, seconds };
}

function formatDuration(totalSeconds: number): string {
  const { hours, minutes, seconds } = secondsToHMS(totalSeconds);
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

function clampTimerSeconds(value: number): number {
  return Math.min(MAX_TIMER_SECONDS, Math.max(MIN_TIMER_SECONDS, value));
}

// Plays three short beeps via the Web Audio API -- no external sound
// file required. `audioContext` should already exist and be tied to
// an earlier user gesture (see ensureAudioContext / handleStartPause
// below), since browsers block audio that isn't gesture-linked.
function playAlarmBeep(audioContext: AudioContext | null) {
  if (!audioContext) {
    return;
  }

  const beepCount = 3;
  const beepDuration = 0.15;
  const beepGap = 0.1;

  for (let i = 0; i < beepCount; i++) {
    const startTime =
      audioContext.currentTime + i * (beepDuration + beepGap);

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = 880;

    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.3, startTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(
      0.0001,
      startTime + beepDuration,
    );

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + beepDuration);
  }
}
// =========================
// PR BADGE (custom tooltip: hover on desktop, long-press on mobile)
// =========================

function PrBadge({
  image,
  exerciseName,
  weight,
  unit,
  reps,
}: {
  image: string;
  exerciseName: string;
  weight: number;
  unit: string;
  reps: number;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  const longPressTimer = useRef<number | null>(null);

  const clearLongPressTimer = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleTouchStart = () => {
    clearLongPressTimer();
    longPressTimer.current = window.setTimeout(() => {
      setShowTooltip(true);
    }, 400);
  };

  const handleTouchEnd = () => {
    clearLongPressTimer();
    // Keep it visible briefly after release so it's actually readable,
    // then auto-dismiss.
    window.setTimeout(() => setShowTooltip(false), 1500);
  };

  return (
    <div
      className="relative"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      <img
        src={image}
        alt={exerciseName}
        draggable={false}
        className="h-8 w-8 select-none"
      />

      {showTooltip && (
        <div className="pointer-events-none absolute bottom-full left-1/2 z-[90] mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-[#111] px-3 py-1.5 text-xs text-white shadow-lg">
          <p className="font-medium">{exerciseName}</p>
          <p className="text-white/60">
            {weight}{unit} x {reps}
          </p>

          {/* little arrow pointing down at the badge */}
          <div className="absolute left-1/2 top-full h-2 w-2 -translate-x-1/2 -translate-y-1 rotate-45 border-b border-r border-white/10 bg-[#111]" />
        </div>
      )}
    </div>
  );
}

// =========================
// ONLINE STATUS DOT
// =========================
//
// Small green dot, used two ways:
// - `variant="avatar"`: absolutely positioned, overlapping the
//   bottom-right corner of an avatar circle. Caller's avatar wrapper
//   needs `relative`.
// - `variant="inline"`: a plain small dot meant to sit inline next to
//   a name/username where there's no avatar to overlay.
function OnlineDot({
  variant = 'inline',
}: {
  variant?: 'avatar' | 'inline';
}) {
  if (variant === 'avatar') {
    return (
      <span
        title="Online"
        className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-black bg-green-500"
      />
    );
  }

  return (
    <span
      title="Online"
      className="h-2 w-2 shrink-0 rounded-full bg-green-500"
    />
  );
}

function Profile1() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [createdAt, setCreatedAt] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [activePopup, setActivePopup] = useState<PopupType>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [isImageOpen, setIsImageOpen] = useState(false);

  // Current workout being created/edited
  const [workoutName, setWorkoutName] = useState('');
  const [exercises, setExercises] = useState<Exercise[]>([]);

  const [workoutSaving, setWorkoutSaving] = useState(false);
  const [setSaving, setSetSaving] = useState(false);

  const [profileMenu, setProfileMenu] = useState<'menu' | 'change'>('menu');
  const [showLogoutPopup, setShowLogoutPopup] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Saved workouts
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [selectedProfileImage, setSelectedProfileImage] =
    useState<File | null>(null);

  const [profileImagePreview, setProfileImagePreview] =
    useState<string | null>(null);

  const [showSaveProfilePopup, setShowSaveProfilePopup] =
    useState(false);

  // Currently selected workout
  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);

  const [showDeleteWorkoutPopup, setShowDeleteWorkoutPopup] =
    useState(false);

  // =========================
  // GALLERY
  // =========================

  const [gallery, setGallery] = useState<GalleryItem[]>([]);

  const [selectedGalleryImage, setSelectedGalleryImage] =
    useState<File | null>(null);

  const [galleryPreview, setGalleryPreview] =
    useState<string | null>(null);

  const [uploadingGalleryImage, setUploadingGalleryImage] =
    useState(false);

  const [deletingGalleryImage, setDeletingGalleryImage] =
    useState<number | null>(null);

  const [confirmDeleteGalleryId, setConfirmDeleteGalleryId] =
    useState<number | null>(null);

  // Which gallery image (if any) is currently shown zoomed-in.
  const [openGalleryImage, setOpenGalleryImage] =
    useState<GalleryItem | null>(null);

  // =========================
  // PROFILE PR (showcased personal records, max 5)
  // =========================

  const [prs, setPrs] = useState<PersonalRecord[]>([]);
  const [prExerciseName, setPrExerciseName] = useState('');
  const [prWeight, setPrWeight] = useState('');
  const [prUnit, setPrUnit] = useState<'kg' | 'lb'>('kg');
  const [prReps, setPrReps] = useState('');
  const [prSaving, setPrSaving] = useState(false);
  const [prError, setPrError] = useState('');
  const [deletingPrId, setDeletingPrId] = useState<number | null>(null);
  const [confirmDeletePrId, setConfirmDeletePrId] =
    useState<number | null>(null);

  // =========================
  // FRIENDS / REQUESTS / SEARCH
  // =========================

  // Which sub-tab is active inside the Friends popup
  const [friendsTab, setFriendsTab] = useState<
    'friends' | 'requests' | 'searchFriends' | 'searchUsers'
  >('friends');

  // FriendResult is extended locally with `isOnline` -- the backend
  // now returns it (see friends.service.ts), but we intersect the
  // type here rather than editing api/friends.ts's FriendResult
  // export, since other call sites of that type don't need it.
  const [friends, setFriends] = useState<
    (FriendResult & { isOnline?: boolean })[]
  >([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [friendsError, setFriendsError] = useState('');

  const [pendingRequests, setPendingRequests] = useState<FriendRequest[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requestActionId, setRequestActionId] = useState<number | null>(null);

  // Two separate search states -- friends-only vs everyone-else
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [friendSearchResults, setFriendSearchResults] = useState<
    (FriendResult & { isOnline?: boolean })[]
  >([]);
  const [searchingFriends, setSearchingFriends] = useState(false);

  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<FriendResult[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [addingFriendId, setAddingFriendId] = useState<number | null>(null);

  // =========================
  // VIEW (READ-ONLY) FRIEND PROFILE
  // =========================

  const [viewedProfile, setViewedProfile] = useState<ViewedProfile | null>(null);
  const [loadingViewedProfile, setLoadingViewedProfile] = useState(false);

  // Full-screen zoom for the viewed profile's photo / gallery images
  // (mirrors the same click-to-zoom pattern as your own gallery).
  const [viewedZoomImage, setViewedZoomImage] = useState<string | null>(null);

  // Blob-fetched gallery images for the friend currently being viewed.
  // getFriendProfile() only returns gallery post metadata (id,
  // mimeType, createdAt), not the images -- the image endpoint needs
  // an Authorization header, so a plain <img src> 401s. Fetched the
  // same way as the owner's own gallery: blob + object URL.
  const [viewedGallery, setViewedGallery] = useState<
    { id: number; imageUrl: string }[]
  >([]);

  // When set, the "inside the workout" read-only exercise list is shown
  // instead of the main profile view.
  const [viewedWorkout, setViewedWorkout] = useState<
    { id: number; name: string; exercises: { id: number; name: string }[] } | null
  >(null);

  const [showRemoveFriendConfirm, setShowRemoveFriendConfirm] = useState(false);
  const [removingFriend, setRemovingFriend] = useState(false);

  // =========================
  // WEIGHT / REPS INPUT DRAFTS
  // =========================
  //
  // The weight/reps <input>s are controlled by selectedWorkout, but
  // that state only ever holds valid numbers. If onChange only wrote
  // back valid numbers, clearing the field (which produces "") had
  // nothing valid to commit, so the input snapped back to the old
  // value on every keystroke -- making it impossible to delete "1"
  // and type "3". These drafts hold the raw in-progress text so the
  // field can be freely cleared/retyped; the value is only parsed,
  // clamped, and committed to selectedWorkout on blur.
  const [weightDrafts, setWeightDrafts] = useState<
    Record<string, string>
  >({});

  const [repsDrafts, setRepsDrafts] = useState<
    Record<string, string>
  >({});

  const setDraftKey = (exerciseId: number, setId: number) =>
    `${exerciseId}:${setId}`;

  // =========================
  // CLOCK / REST TIMER
  // =========================

  const [now, setNow] = useState(() => new Date());

  const [timerDuration, setTimerDuration] = useState(60);
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  const audioContextRef = useRef<AudioContext | null>(null);

  // Refs to the three independently-scrollable duration segments
  // inside the clock popup (hover hours / scroll to adjust hours,
  // same for minutes and seconds).
  const hourSegmentRef = useRef<HTMLDivElement | null>(null);
  const minuteSegmentRef = useRef<HTMLDivElement | null>(null);
  const secondSegmentRef = useRef<HTMLDivElement | null>(null);

  // Counter for locally-added (not-yet-saved) sets. Each gets its own
  // unique negative id so multiple new sets in the same exercise don't
  // collide (they all used to share id 0, which broke draft-editing
  // since the weight/reps input keys weren't unique).
  const nextLocalSetId = useRef(-1);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const token = localStorage.getItem('accessToken');

        if (!token) {
          console.error('No access token');
          return;
        }

        const payload = JSON.parse(atob(token.split('.')[1]));

        // NOTE: adjust this to whatever claim your JWT actually uses
        // (e.g. payload.sub, payload.id, payload.userId)
        const extractedUserId = Number(payload.userId ?? payload.sub);

        if (!extractedUserId || Number.isNaN(extractedUserId)) {
          console.error('No valid userId in token');
          return;
        }

        setUserId(extractedUserId);

        const galleryPosts = await getGalleryPosts(extractedUserId);

        const galleryWithImages = await Promise.all(
          galleryPosts.map(async (post) => {
            const blob = await getGalleryImage(
              extractedUserId,
              post.id,
            );

            return {
              ...post,
              imageUrl: URL.createObjectURL(blob),
            };
          }),
        );

        setGallery(galleryWithImages);

        const data = await getProfile(extractedUserId);

        setDisplayName(data.displayName);
        setCreatedAt(data.createdAt);
        setIsVerified(Boolean(data.isVerified));

        // Use extractedUserId directly here, not the `userId` state --
        // setUserId() above hasn't taken effect yet on this render.
        setProfileImage(
          `${getProfileImageUrl(extractedUserId)}?t=${Date.now()}`,
        );

        if (data.workouts) {
          setWorkouts(data.workouts);
        }

        const prsData = await getPersonalRecords();
        setPrs(prsData);

        console.log('Profile data:', data);
      } catch (error) {
        console.error('Failed to load profile:', error);
      }
    };

    loadProfile();
  }, []);

  // Live clock -- ticks once a second, independent of the rest timer.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  // Presence heartbeat -- lets friends see this user as online. Fires
  // immediately on mount, then on a timer for as long as the app is
  // open. Errors are just logged; a missed beat isn't worth
  // interrupting the user over, and the next tick will retry.
  useEffect(() => {
    sendHeartbeat().catch((error) => {
      console.error('Failed to send heartbeat:', error);
    });

    const intervalId = window.setInterval(() => {
      sendHeartbeat().catch((error) => {
        console.error('Failed to send heartbeat:', error);
      });
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, []);

  // Proactive session refresh -- keeps a real ~3h session alive
  // without ever hitting the 1h accessToken expiry mid-workout. The
  // refreshToken itself lives in an httpOnly cookie the browser sends
  // automatically (see refresh() in api/auth.ts), so this just needs
  // to swap the stored accessToken for a new one periodically.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      refresh()
        .then((data) => {
          localStorage.setItem('accessToken', data.accessToken);
        })
        .catch((error) => {
          // A failed refresh usually means the refresh cookie itself
          // expired/was revoked -- nothing to do here, the next API
          // call will 401 and the person will need to log back in.
          console.error('Failed to refresh session:', error);
        });
    }, TOKEN_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, []);

  // Rest timer countdown -- only runs while timerRunning is true.
  // Uses a functional state update so it doesn't need remainingSeconds
  // in its dependency array (avoids restarting the interval every
  // second just because the displayed value changed).
  useEffect(() => {
    if (!timerRunning) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setTimerRunning(false);
          playAlarmBeep(audioContextRef.current);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [timerRunning]);

  // Adjusts the timer duration by a relative number of seconds
  // (positive or negative), clamped to the allowed range. Uses a
  // functional state update so callers don't need timerDuration in
  // their dependency arrays.
  const adjustTimerDuration = (deltaSeconds: number) => {
    if (timerRunning) {
      return;
    }

    setTimerDuration((prev) => {
      const clamped = clampTimerSeconds(prev + deltaSeconds);
      setRemainingSeconds(clamped);
      return clamped;
    });
  };

  // Wheel-to-adjust-duration, attached as NATIVE listeners with
  // { passive: false } -- one per HH/MM/SS segment, so hovering the
  // hour segment and scrolling adjusts hours, hovering minutes
  // adjusts minutes, and hovering seconds adjusts seconds.
  //
  // React's onWheel prop is passive by default, so calling
  // e.preventDefault() inside a JSX onWheel handler does NOT stop the
  // page from scrolling -- that's why scrolling over the timer used
  // to scroll the whole page. Attaching listeners manually lets us
  // actually block the page scroll.
  useEffect(() => {
    if (activePopup !== 'clock') {
      return;
    }

    const segments: Array<
      [React.RefObject<HTMLDivElement | null>, number]
    > = [
      [hourSegmentRef, SECONDS_IN_HOUR],
      [minuteSegmentRef, SECONDS_IN_MINUTE],
      [secondSegmentRef, 1],
    ];

    const cleanups: Array<() => void> = [];
    const TOUCH_STEP_PX = 15;

    for (const [ref, stepSeconds] of segments) {
      const el = ref.current;

      if (!el) {
        continue;
      }

      const handleWheel = (e: WheelEvent) => {
        if (timerRunning) {
          return;
        }

        e.preventDefault();

        const delta = e.deltaY < 0 ? stepSeconds : -stepSeconds;

        adjustTimerDuration(delta);
      };

      el.addEventListener('wheel', handleWheel, { passive: false });
      cleanups.push(() => el.removeEventListener('wheel', handleWheel));

      // Touch equivalent of the wheel handler above -- mobile has no
      // wheel events, so drag up/down on a segment instead. Tracks
      // the running distance dragged and fires one adjustTimerDuration
      // per TOUCH_STEP_PX crossed, in either direction.
      let touchStartY: number | null = null;
      let touchAccumulatedPx = 0;

      const handleTouchStart = (e: TouchEvent) => {
        if (timerRunning) {
          return;
        }

        touchStartY = e.touches[0].clientY;
        touchAccumulatedPx = 0;
      };

      const handleTouchMove = (e: TouchEvent) => {
        if (timerRunning || touchStartY === null) {
          return;
        }

        e.preventDefault();

        const currentY = e.touches[0].clientY;
        const deltaY = touchStartY - currentY; // drag up = increase
        touchStartY = currentY;
        touchAccumulatedPx += deltaY;

        while (touchAccumulatedPx >= TOUCH_STEP_PX) {
          adjustTimerDuration(stepSeconds);
          touchAccumulatedPx -= TOUCH_STEP_PX;
        }

        while (touchAccumulatedPx <= -TOUCH_STEP_PX) {
          adjustTimerDuration(-stepSeconds);
          touchAccumulatedPx += TOUCH_STEP_PX;
        }
      };

      const handleTouchEnd = () => {
        touchStartY = null;
        touchAccumulatedPx = 0;
      };

      el.addEventListener('touchstart', handleTouchStart, { passive: false });
      el.addEventListener('touchmove', handleTouchMove, { passive: false });
      el.addEventListener('touchend', handleTouchEnd);
      el.addEventListener('touchcancel', handleTouchEnd);

      cleanups.push(() => {
        el.removeEventListener('touchstart', handleTouchStart);
        el.removeEventListener('touchmove', handleTouchMove);
        el.removeEventListener('touchend', handleTouchEnd);
        el.removeEventListener('touchcancel', handleTouchEnd);
      });
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [activePopup, timerRunning]);

  // Lazily creates (and resumes) the AudioContext. Only ever called
  // from handleStartPause, i.e. from inside a real click handler --
  // browsers require that for audio to be allowed to play later.
  const ensureAudioContext = (): AudioContext => {
    if (!audioContextRef.current) {
      const AudioContextClass = (window.AudioContext ||
        (window as any).webkitAudioContext) as typeof AudioContext;

      audioContextRef.current = new AudioContextClass();
    }

    return audioContextRef.current;
  };

  const handleStartPause = () => {
    if (timerRunning) {
      setTimerRunning(false);
      return;
    }

    const audioContext = ensureAudioContext();

    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    if (remainingSeconds === 0) {
      setRemainingSeconds(timerDuration);
    }

    setTimerRunning(true);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setRemainingSeconds(timerDuration);
  };

  const handleSetTimerDuration = (nextDuration: number) => {
    if (timerRunning) {
      return;
    }

    const clamped = clampTimerSeconds(nextDuration);
    setTimerDuration(clamped);
    setRemainingSeconds(clamped);
  };

  // =========================
  // WORKOUT FUNCTIONS
  // =========================

  // Whether the create/edit form is currently editing an existing
  // workout (selectedWorkout set) vs creating a brand new one.
  const editingWorkout = selectedWorkout !== null;

  const openWorkoutPopup = () => {
    setWorkoutName('');
    setExercises([]);
    setSelectedWorkout(null);
    setActivePopup('workout');
  };

  const openWorkout = async (workout: Workout) => {
    try {
      const freshWorkouts = await getWorkouts();

      const freshWorkout = freshWorkouts.find(
        (item: Workout) => item.id === workout.id,
      );

      if (!freshWorkout) {
        return;
      }

      setSelectedWorkout(freshWorkout);
      setActivePopup('workoutDetail');

    } catch (error) {
      console.error(
        'Failed to load workout:',
        error,
      );
    }
  };

  const closePopup = () => {
    setActivePopup(null);
    setSelectedWorkout(null);
    setWorkoutName('');
    setExercises([]);
    setShowDeleteWorkoutPopup(false);
    setShowLogoutPopup(false);
    setProfileMenu('menu');
    setFriendsTab('friends');
    setFriendSearchQuery('');
    setFriendSearchResults([]);
    setUserSearchQuery('');
    setUserSearchResults([]);
    setSearchError('');
    setViewedProfile(null);
    setViewedZoomImage(null);
    setViewedWorkout(null);
    setShowRemoveFriendConfirm(false);
    setViewedGallery((prev) => {
      prev.forEach((image) => URL.revokeObjectURL(image.imageUrl));
      return [];
    });
    setPrExerciseName('');
    setPrWeight('');
    setPrUnit('kg');
    setPrReps('');
    setPrError('');
    setConfirmDeletePrId(null);
    handleCancelProfileImage();
  };

  const handleCancelProfileImage = () => {
    if (profileImagePreview) {
      URL.revokeObjectURL(profileImagePreview);
    }
    setSelectedProfileImage(null);
    setProfileImagePreview(null);
    setShowSaveProfilePopup(false);
  };

  const handleDeleteWorkout = async () => {
    if (!selectedWorkout) {
      return;
    }

    try {
      await deleteWorkout(selectedWorkout.id);

      const updatedWorkouts = await getWorkouts();

      setWorkouts(updatedWorkouts);

      setShowDeleteWorkoutPopup(false);
      closePopup();

    } catch (error) {
      console.error(
        'Failed to delete workout:',
        error,
      );
    }
  };

  // Only stages the file for preview -- does NOT upload.
  // The actual upload happens in handleSaveProfileImage, once the
  // user confirms via the "Save Changes?" popup.
  const handleProfileImageChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];

    if (!file) {
      return;
    }

    // Revoke any previous preview URL before creating a new one
    if (profileImagePreview) {
      URL.revokeObjectURL(profileImagePreview);
    }

    setSelectedProfileImage(file);

    const previewUrl = URL.createObjectURL(file);
    setProfileImagePreview(previewUrl);
  };

  const handleSaveProfileImage = async () => {
    if (!selectedProfileImage || userId === null) {
      setShowSaveProfilePopup(false);
      return;
    }

    try {
      setUploadingImage(true);

      await uploadProfileImage(selectedProfileImage);

      setProfileImage(
        `${getProfileImageUrl(userId)}?t=${Date.now()}`,
      );

      if (profileImagePreview) {
        URL.revokeObjectURL(profileImagePreview);
      }

      setSelectedProfileImage(null);
      setProfileImagePreview(null);
      setShowSaveProfilePopup(false);
      setActivePopup(null);

    } catch (error) {
      console.error(
        'Failed to save profile image:',
        error,
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);

      // Remove access token immediately
      localStorage.removeItem('accessToken');

      // Tell backend to invalidate refresh token
      await logout();

      // Close popups
      setShowLogoutPopup(false);
      setActivePopup(null);
      setProfileMenu('menu');

      // Go to login and replace current history entry
      navigate('/login', { replace: true });

    } catch (error) {
      console.error('Logout failed:', error);

      // Even if backend logout fails,
      // the browser should still consider the user logged out
      localStorage.removeItem('accessToken');
      navigate('/login', { replace: true });

    } finally {
      setLoggingOut(false);
    }
  };

  // Idle logout -- 10 minutes with zero real user input (mouse,
  // keyboard, touch, scroll) forces a logout to /login. Deliberately
  // does NOT count the heartbeat/pending-count polling as activity --
  // only actual interaction resets the clock, since the whole point
  // is to stop an abandoned-but-open tab from keeping Neon awake.
  // The idle check itself is a local timestamp comparison, so it
  // never touches the network on its own.
  useEffect(() => {
    let lastActivityAt = Date.now();
    let hasLoggedOut = false;

    const markActivity = () => {
      lastActivityAt = Date.now();
    };

    const activityEvents = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'wheel',
    ];

    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, markActivity, { passive: true }),
    );

    const intervalId = window.setInterval(() => {
      if (hasLoggedOut) {
        return;
      }

      const idleForMs = Date.now() - lastActivityAt;

      if (idleForMs >= IDLE_LOGOUT_MS) {
        hasLoggedOut = true;
        handleLogout();
      }
    }, IDLE_CHECK_INTERVAL_MS);

    return () => {
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, markActivity),
      );
      window.clearInterval(intervalId);
    };
  }, [handleLogout]);

  // =========================
  // GALLERY FUNCTIONS
  // =========================

  const handleGalleryImageChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];

    if (!file) {
      return;
    }

    // Frontend protection
    if (gallery.length >= 3) {
      console.error('Maximum of 3 gallery images allowed');
      return;
    }

    // Remove old preview
    if (galleryPreview) {
      URL.revokeObjectURL(galleryPreview);
    }

    setSelectedGalleryImage(file);

    const previewUrl = URL.createObjectURL(file);

    setGalleryPreview(previewUrl);
  };

  const handleSaveGalleryImage = async () => {
    if (!selectedGalleryImage) {
      return;
    }

    if (gallery.length >= 3) {
      console.error('Maximum of 3 gallery images allowed');
      return;
    }

    try {
      setUploadingGalleryImage(true);

      const createdPost = await uploadGalleryImage(
        selectedGalleryImage,
      );

      console.log('Gallery image uploaded:', createdPost);

      if (userId === null) {
        return;
      }

      // Get actual image from backend
      const blob = await getGalleryImage(
        userId,
        createdPost.id,
      );

      const imageUrl = URL.createObjectURL(blob);

      setGallery((prev) => [
        ...prev,
        {
          id: createdPost.id,
          mimeType: createdPost.mimeType,
          createdAt: createdPost.createdAt,
          imageUrl,
        },
      ]);

      // Cleanup preview
      if (galleryPreview) {
        URL.revokeObjectURL(galleryPreview);
      }

      setSelectedGalleryImage(null);
      setGalleryPreview(null);

      setActivePopup(null);

    } catch (error) {
      console.error(
        'Failed to upload gallery image:',
        error,
      );
    } finally {
      setUploadingGalleryImage(false);
    }
  };

  const handleDeleteGalleryImage = async (
    postId: number,
  ) => {
    try {
      setDeletingGalleryImage(postId);

      await deleteGalleryImage(postId);

      setGallery((prev) => {
        const deleted = prev.find(
          (image) => image.id === postId,
        );

        if (deleted) {
          URL.revokeObjectURL(deleted.imageUrl);
        }

        return prev.filter(
          (image) => image.id !== postId,
        );
      });

      // If the image being zoomed-in on was just deleted, close the zoom.
      setOpenGalleryImage((prev) =>
        prev && prev.id === postId ? null : prev,
      );

    } catch (error) {
      console.error(
        'Failed to delete gallery image:',
        error,
      );
    } finally {
      setDeletingGalleryImage(null);
      setConfirmDeleteGalleryId(null);
    }
  };

  // =========================
  // PROFILE PR FUNCTIONS
  // =========================

  const loadPrs = async () => {
    try {
      const data = await getPersonalRecords();
      setPrs(data);
    } catch (error) {
      console.error('Failed to load personal records:', error);
    }
  };

  const handleCreatePr = async () => {
    const name = prExerciseName.trim();
    const weightNum = Number(prWeight);
    const repsNum = Number(prReps);

    if (!name) {
      setPrError('Enter an exercise name.');
      return;
    }

    if (!prWeight || Number.isNaN(weightNum) || weightNum <= 0) {
      setPrError('Enter a valid weight.');
      return;
    }

    if (!prReps || Number.isNaN(repsNum) || repsNum <= 0) {
      setPrError('Enter valid reps.');
      return;
    }

    if (prs.length >= 5) {
      setPrError('You can showcase a maximum of 5 PRs.');
      return;
    }

    setPrError('');

    try {
      setPrSaving(true);

      const created = await createPersonalRecord(
        name,
        weightNum,
        prUnit,
        repsNum,
      );

      setPrs((prev) => [...prev, created]);

      setPrExerciseName('');
      setPrWeight('');
      setPrReps('');
      setPrUnit('kg');

    } catch (error: any) {
      console.error('Failed to create personal record:', error);
      setPrError(error?.message || 'Failed to create PR.');
    } finally {
      setPrSaving(false);
    }
  };

  const handleDeletePr = async (prId: number) => {
    try {
      setDeletingPrId(prId);

      await deletePersonalRecord(prId);

      // Reload so displayed slots stay in sync with the backend's
      // reindexing (it compacts remaining PRs down to 1..n on delete).
      await loadPrs();

    } catch (error) {
      console.error('Failed to delete personal record:', error);
    } finally {
      setDeletingPrId(null);
      setConfirmDeletePrId(null);
    }
  };

  // =========================
  // FRIENDS / REQUESTS / SEARCH FUNCTIONS
  // =========================

  const handleSearchFriends = async () => {
    if (!friendSearchQuery.trim()) {
      setFriendSearchResults([]);
      return;
    }

    setSearchError('');

    try {
      setSearchingFriends(true);

      const results = await searchFriends(friendSearchQuery.trim());

      setFriendSearchResults(results);

    } catch (error: any) {
      console.error('Failed to search friends:', error);
      setSearchError(error?.message || 'Search failed. Try again.');
      setFriendSearchResults([]);
    } finally {
      setSearchingFriends(false);
    }
  };

  const handleSearchUsers = async () => {
    if (!userSearchQuery.trim()) {
      setUserSearchResults([]);
      return;
    }

    setSearchError('');

    try {
      setSearchingUsers(true);

      const results = await searchUsers(userSearchQuery.trim());

      setUserSearchResults(results);

    } catch (error: any) {
      console.error('Failed to search users:', error);
      setSearchError(error?.message || 'Search failed. Try again.');
      setUserSearchResults([]);
    } finally {
      setSearchingUsers(false);
    }
  };

  const handleAddFriend = async (targetUserId: number) => {
    try {
      setAddingFriendId(targetUserId);

      await sendFriendRequest(targetUserId);

      setUserSearchResults((prev) =>
        prev.map((user) =>
          user.id === targetUserId
            ? { ...user, relationship: 'REQUEST_SENT' }
            : user,
        ),
      );

    } catch (error: any) {
      console.error('Failed to send friend request:', error);
      setSearchError(
        error?.message || 'Failed to send friend request.',
      );
    } finally {
      setAddingFriendId(null);
    }
  };

  const loadFriends = async () => {
    setFriendsError('');

    try {
      setLoadingFriends(true);

      const data = await getFriends();

      setFriends(data);

    } catch (error: any) {
      console.error('Failed to load friends:', error);
      setFriendsError(error?.message || 'Failed to load friends.');
    } finally {
      setLoadingFriends(false);
    }
  };

  const loadPendingRequests = async () => {
    setLoadingRequests(true);

    try {
      const data = await getPendingRequests();

      setPendingRequests(data);
      setPendingCount(data.length);

    } catch (error) {
      console.error('Failed to load requests:', error);
    } finally {
      setLoadingRequests(false);
    }
  };

  const refreshPendingCount = async () => {
    try {
      const count = await getPendingRequestCount();
      setPendingCount(count);
    } catch (error) {
      console.error('Failed to load request count:', error);
    }
  };

  const handleAcceptRequest = async (requestId: number) => {
    try {
      setRequestActionId(requestId);

      await acceptFriendRequest(requestId);

      setPendingRequests((prev) =>
        prev.filter((request) => request.id !== requestId),
      );
      setPendingCount((prev) => Math.max(0, prev - 1));

      loadFriends();

    } catch (error) {
      console.error('Failed to accept request:', error);
    } finally {
      setRequestActionId(null);
    }
  };

  const handleRejectRequest = async (requestId: number) => {
    try {
      setRequestActionId(requestId);

      await rejectFriendRequest(requestId);

      setPendingRequests((prev) =>
        prev.filter((request) => request.id !== requestId),
      );
      setPendingCount((prev) => Math.max(0, prev - 1));

    } catch (error) {
      console.error('Failed to reject request:', error);
    } finally {
      setRequestActionId(null);
    }
  };

  const openFriendProfile = async (friendUserId: number) => {
    setActivePopup('viewProfile');
    setLoadingViewedProfile(true);
    setViewedWorkout(null);
    setViewedZoomImage(null);
    setShowRemoveFriendConfirm(false);

    // Revoke any object URLs from a previously-viewed profile before
    // fetching the next one.
    setViewedGallery((prev) => {
      prev.forEach((image) => URL.revokeObjectURL(image.imageUrl));
      return [];
    });

    try {
      const profile = await getFriendProfile(friendUserId);
      setViewedProfile(profile);

      const galleryWithImages = await Promise.all(
        profile.galleryPosts.map(
          async (post: { id: number; mimeType: string; createdAt: string }) => {
            const blob = await getGalleryImage(profile.id, post.id);

            return {
              id: post.id,
              imageUrl: URL.createObjectURL(blob),
            };
          },
        ),
      );

      setViewedGallery(galleryWithImages);

    } catch (error) {
      console.error('Failed to load profile:', error);
      setViewedProfile(null);
    } finally {
      setLoadingViewedProfile(false);
    }
  };

  // Removing a friend deletes the single shared `friendship` row on the
  // backend, so this is inherently bidirectional -- neither account
  // stays friends with the other after this succeeds.
  const handleRemoveFriend = async () => {
    if (!viewedProfile?.friendshipId) {
      return;
    }

    try {
      setRemovingFriend(true);

      await removeFriend(viewedProfile.friendshipId);

      setShowRemoveFriendConfirm(false);
      setViewedProfile(null);
      setActivePopup('friends');
      setFriendsTab('friends');

      // Refresh whichever lists could now be stale.
      loadFriends();
      setFriendSearchResults((prev) =>
        prev.filter((user) => user.id !== viewedProfile.id),
      );

    } catch (error) {
      console.error('Failed to remove friend:', error);
    } finally {
      setRemovingFriend(false);
    }
  };

  // Load the friends list / requests fresh whenever the relevant tab
  // becomes active inside the Friends popup.
  useEffect(() => {
    if (activePopup === 'friends') {
      if (friendsTab === 'friends') {
        loadFriends();
      }
      if (friendsTab === 'requests') {
        loadPendingRequests();
      }
    }
  }, [activePopup, friendsTab]);

  // Poll the pending-request count for the notification badge,
  // independent of whether the Friends popup is open.
  useEffect(() => {
    refreshPendingCount();

    const intervalId = window.setInterval(refreshPendingCount, 30000);

    return () => window.clearInterval(intervalId);
  }, []);

  // =========================
  // SET FUNCTIONS (local edits, synced on save / immediately on remove)
  // =========================

  const addSet = (exerciseId: number) => {
    setSelectedWorkout((prev) => {
      if (!prev) {
        return prev;
      }

      return {
        ...prev,
        exercises: prev.exercises.map((exercise) => {
          if (exercise.id !== exerciseId) {
            return exercise;
          }

          return {
            ...exercise,
            sets: [
              ...exercise.sets,
              {
                id: nextLocalSetId.current--,
                weight: 1,
                reps: 1,
              },
            ],
          };
        }),
      };
    });
  };

  const updateLocalSet = (
    exerciseId: number,
    setId: number,
    field: 'weight' | 'reps',
    value: number,
  ) => {
    setSelectedWorkout((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        exercises: prev.exercises.map((exercise) => {
          if (exercise.id !== exerciseId) {
            return exercise;
          }

          return {
            ...exercise,
            sets: exercise.sets.map((set) => {
              if (set.id !== setId) {
                return set;
              }

              return {
                ...set,
                [field]: value,
              };
            }),
          };
        }),
      };
    });
  };

  const removeSet = async (
    exerciseId: number,
    set: WorkoutSet,
  ) => {
    try {
      // Only delete from database if this set
      // actually exists there (i.e. isn't a locally-added,
      // not-yet-saved set with id 0).
      if (set.id > 0 && selectedWorkout) {
        await deleteSet(
          selectedWorkout.id,
          exerciseId,
          set.id,
        );
      }

      setSelectedWorkout((prev) => {
        if (!prev) {
          return prev;
        }

        return {
          ...prev,

          exercises: prev.exercises.map((exercise) => {
            if (exercise.id !== exerciseId) {
              return exercise;
            }

            return {
              ...exercise,

              sets: exercise.sets.filter(
                (currentSet) =>
                  currentSet.id !== set.id,
              ),
            };
          }),
        };
      });
    } catch (error) {
      console.error(
        'Failed to remove set:',
        error,
      );
    }
  };

  // =========================
  // WORKOUT NAME / EXERCISE LIST SAVE
  // (handles both creating a brand new workout and editing an
  // existing one's name + exercise list)
  // =========================

  const saveWorkout = async () => {
    if (!workoutName.trim()) {
      return;
    }

    const validExercises = exercises.filter(
      (exercise) => exercise.name.trim() !== '',
    );

    try {
      setWorkoutSaving(true);

      /*
       * =========================
       * CREATE WORKOUT
       * =========================
       */

      if (!selectedWorkout) {
        const createdWorkout = await createWorkout(
          workoutName.trim(),
        );

        for (const exercise of validExercises) {
          await createExercise(
            createdWorkout.id,
            exercise.name.trim(),
          );
        }

        const updatedWorkouts = await getWorkouts();

        setWorkouts(updatedWorkouts);

        closePopup();

        return;
      }

      /*
       * =========================
       * UPDATE WORKOUT
       * =========================
       */

      await updateWorkout(
        selectedWorkout.id,
        workoutName.trim(),
      );

      /*
       * DETERMINE REMOVED EXERCISES
       */

      const currentExerciseIds = new Set(
        validExercises
          .filter((exercise) => exercise.id > 0)
          .map((exercise) => exercise.id),
      );

      const removedExercises =
        selectedWorkout.exercises.filter(
          (oldExercise) =>
            !currentExerciseIds.has(oldExercise.id),
        );

      /*
       * DELETE REMOVED EXERCISES
       */

      for (const exercise of removedExercises) {
        await deleteExercise(
          selectedWorkout.id,
          exercise.id,
        );
      }

      /*
       * CREATE NEW EXERCISES
       */

      for (const exercise of validExercises) {
        if (exercise.id <= 0) {
          await createExercise(
            selectedWorkout.id,
            exercise.name.trim(),
          );
        }
      }

      /*
       * UPDATE EXISTING EXERCISES
       */

      for (const exercise of validExercises) {
        if (exercise.id > 0) {
          await updateExercise(
            selectedWorkout.id,
            exercise.id,
            exercise.name.trim(),
          );
        }
      }

      /*
       * RELOAD
       */

      const updatedWorkouts = await getWorkouts();

      setWorkouts(updatedWorkouts);

      const updatedWorkout = updatedWorkouts.find(
        (workout: Workout) => workout.id === selectedWorkout.id,
      );

      if (updatedWorkout) {
        // Drop back into the detail view with fresh data,
        // rather than closing the popup entirely.
        setSelectedWorkout(updatedWorkout);
        setActivePopup('workoutDetail');
      } else {
        closePopup();
      }

    } catch (error) {
      console.error(
        'Failed to save workout:',
        error,
      );
    } finally {
      setWorkoutSaving(false);
    }
  };

  // =========================
  // SET SAVE (weight/reps edits + newly-added sets)
  // Set removal is already synced immediately in removeSet, so this
  // only needs to create locally-added sets (id === 0) and push
  // edited weight/reps for existing sets (id > 0).
  // =========================

  const saveWorkoutSets = async () => {
    if (!selectedWorkout) {
      return;
    }

    try {
      setSetSaving(true);

      // Check whether there are new sets to create
      const hasNewSets = selectedWorkout.exercises.some(
        (exercise) =>
          exercise.sets.some((set) => set.id <= 0),
      );

      let sessionId: number | null = null;

      // Create a workout session only when
      // there are new sets to save.
      if (hasNewSets) {
        const session = await createWorkoutSession(
          selectedWorkout.id,
        );

        sessionId = session.id;
      }

      // Save every set
      for (const exercise of selectedWorkout.exercises) {
        for (const set of exercise.sets) {

          // =========================
          // NEW SET
          // =========================

          if (set.id <= 0) {
            if (sessionId === null) {
              continue;
            }

            await createSet(
              selectedWorkout.id,
              sessionId,
              exercise.id,
              set.weight,
              set.reps,
            );

            continue;
          }

          // =========================
          // EXISTING SET
          // =========================

          // Only update real database IDs.
          if (set.id > 0) {
            await updateSet(
              selectedWorkout.id,
              exercise.id,
              set.id,
              set.weight,
              set.reps,
            );
          }
        }
      }

      // =========================
      // RELOAD WORKOUTS
      // =========================

      const updatedWorkouts = await getWorkouts();

      setWorkouts(updatedWorkouts);

      const updatedWorkout = updatedWorkouts.find(
        (workout: Workout) =>
          workout.id === selectedWorkout.id,
      );

      if (updatedWorkout) {
        setSelectedWorkout(updatedWorkout);
      }

      // =========================
      // CLOSE POPUP
      // =========================

      setActivePopup(null);
      setSelectedWorkout(null);

    } catch (error) {
      console.error(
        'Failed to save workout sets:',
        error,
      );
    } finally {
      setSetSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full justify-center bg-[#060606]">

      {/* =========================
          MOBILE-ONLY FIXED TOP-RIGHT ELLIPSIS
          Since the bottom nav no longer includes a Profile entry,
          this stays anchored to the top-right of the viewport
          (not the header) so it's always reachable while scrolling.
      ========================= */}

      <button
        type="button"
        onClick={() => {
          setProfileMenu('menu');
          setShowLogoutPopup(false);
          setActivePopup('profile');
        }}
        style={{ backgroundImage: `url(${icon_ellipsis})` }}
        className="fixed right-3 top-3 z-40 h-[36px] w-[36px] rounded-lg border border-white/10 bg-black/80 bg-[length:20px] bg-no-repeat bg-center text-white backdrop-blur-md hover:bg-[#555555] sm:hidden"
        title="Profile menu"
      >
      </button>

      <div className="min-h-screen w-full max-w-[1200px] bg-black pb-[76px] sm:pb-0">

        {/* =========================
            PROFILE HEADER
        ========================= */}

        <div
          className="relative flex flex-col sm:flex-row sm:h-[200px] w-full border-b border-white/10 bg-black py-5 sm:py-0"
        >
        <div className='absolute right-0 hidden sm:block'>
             {/* PROFILE BUTTON -- desktop only; on mobile this lives in the
                 fixed top-right button above */}

            <button
              type="button"
              onClick={() => {
                setProfileMenu('menu');
                setShowLogoutPopup(false);
                setActivePopup('profile');
              }}
              style={{ backgroundImage: `url(${icon_ellipsis})` }}
              className="h-[40px] w-[40px] rounded-lg bg-[length:25px] bg-no-repeat bg-center text-white pl-auto hover:bg-[#555555]"
            >
            </button>
        </div>

          <div className="flex w-full sm:w-[200px] items-center justify-center ">

            <div className="h-[110px] w-[110px] sm:h-[140px] sm:w-[140px] overflow-hidden rounded-xl">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt="Profile"
                  onClick={() => setIsImageOpen(true)}
                  className="h-full w-full object-cover cursor-pointer transition-transform duration-200 hover:scale-105"
                  onError={() => setProfileImage(null)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-white/10 text-white/50">
                  No Image
                </div>
              )}
              {isImageOpen && profileImage && (
                    <div
                        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70"
                        onClick={() => setIsImageOpen(false)}
                    >
                        <img
                        src={profileImage}
                        alt="Profile"
                        className="max-h-[80vh] max-w-[80vw] rounded-lg object-contain"
                        onClick={(e) => e.stopPropagation()}
                        />
                    </div>
                    )}
            </div>

          </div>

          <div className="flex w-full sm:w-auto flex-col items-center sm:items-start bg-black leading-7 px-4 sm:px-0 text-center sm:text-left">

            <p className="font-inter pt-2 sm:pt-10 text-xl sm:text-[25px] text-white font-bold flex items-center gap-2">
                {displayName}
                {isVerified && (
                  <img
                      src={verified}
                      alt="Verified"
                      className="h-6 w-6"
                  />
                )}
            </p>

            <p className="text-[10px] text-[#575757]">
              {createdAt &&
                new Date(createdAt).toLocaleDateString(undefined, {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
            </p>
                {prs.length > 0 && (
                    <div className='flex gap-1'>
                        {[...prs]
                        .sort((a, b) => a.slot - b.slot)
                        .slice(0, 5)
                        .map((pr, index) => (
                            <PrBadge
                            key={pr.id}
                            image={PR_IMAGES[index]}
                            exerciseName={pr.exerciseName}
                            weight={pr.weight}
                            unit={pr.unit}
                            reps={pr.reps}
                            />
                        ))}
                    </div>
                    )}
          </div>
          <div className="hidden sm:flex items-center ml-auto bg-white">
            
          </div>

          {/* CLOCK / REST TIMER + FRIENDS (far right) */}

         <div className="flex w-full sm:w-auto flex-col items-center justify-center gap-3 bg-black px-4 sm:px-0 sm:ml-auto ">
  <button
    type="button"
    onClick={() => setActivePopup('clock')}
    title="Open rest timer"
    className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-black px-3 py-2 transition hover:border-white/30 lg:mr-[10px] sm:mr-[0px]"
  >
    <div className="font-mono text-sm tracking-widest text-green-500">
      {formatClockTime(now)}
    </div>

    <div
      className={`font-mono text-lg tracking-widest ${
        remainingSeconds === 0 ? 'text-red-500' : 'text-white'
      }`}
    >
      {formatDuration(remainingSeconds)}
    </div>
  </button>

  {/* FRIENDS / PR -- desktop/tablet only. On mobile these live in the
      bottom nav, with the same notification badge for Friends. */}
  <div className="hidden sm:flex items-center gap-2">

    <button
      type="button"
      onClick={() => {
        setFriendsTab('friends');
        setActivePopup('friends');
      }}
      className="relative flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-white transition hover:border-white/30"
    >
      <UsersIcon size={15} />
      Friends
      {pendingCount > 0 && (
        <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
          {pendingCount > 9 ? '9+' : pendingCount}
        </span>
      )}
    </button>

    <button
      type="button"
      onClick={() => setActivePopup('pr')}
      className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-white transition hover:border-white/30"
    >
      <Trophy size={15} />
      PR
    </button>

  </div>
</div>

        </div>


        {/* =========================
            WORKOUT SECTION
        ========================= */}

        <div
          className="flex flex-col border-b border-white/10 bg-black"
        >

          {/* WORKOUT HEADER (hidden when empty -- button moves to the centered empty state instead) */}

          {workouts.length > 0 && (

            <div className="flex items-center bg-black px-3 sm:px-4 py-3">

              <p className="font-inter text-white">
                WORKOUT
              </p>

              {/* "+" hides once the max of 7 workouts is reached, and only
                  shows on desktop -- mobile uses the bottom nav's add button */}
              {workouts.length < MAX_WORKOUTS && (

                <button
                  type="button"
                  onClick={openWorkoutPopup}
                  className="ml-auto mt-2 hidden h-[40px] w-[40px] rounded-lg text-white bg-[length:25px] bg-no-repeat bg-center hover:bg-[#555555] sm:block"
                   style={{ backgroundImage: `url(${icon_add})` }}
                  
                >
                </button>

              )}

            </div>

          )}


          {/* WORKOUT LIST */}

          {workouts.length === 0 ? (

            <div className="flex min-h-[280px] sm:min-h-[500px] flex-col items-center justify-center gap-2 bg-black p-4">

              <p className="text-sm text-white/50">
                No workout yet
              </p>

              <p className="text-white">
                Workout
              </p>

              <button
                type="button"
                onClick={openWorkoutPopup}
                style={{ backgroundImage: `url(${icon_add})` }}
              className="h-[40px] w-[40px] rounded-lg bg-[length:25px] bg-no-repeat bg-center text-white pl-auto hover:bg-[#555555]"
              >
              </button>

            </div>

          ) : (

            <div className="grid min-h-[280px] sm:min-h-[500px] grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 bg-transparent p-4">

              {workouts.map((workout) => (

                <div
                  key={workout.id}
                  onClick={() => openWorkout(workout)}
                  className="transition-transform duration-1000 hover:scale-150 aspect-square cursor-pointer overflow-hidden rounded-lg transition hover:opacity-90"
                >

                  <img
                    src={getWorkoutImageSrc(workout.id, workout.name)}
                    alt={workout.name}
                    className="h-full w-full object-contain"
                  />

                </div>

              ))}

            </div>

          )}

        </div>


        {/* =========================
            GALLERY SECTION
        ========================= */}

        <div>

        {/* GALLERY HEADER (hidden when empty -- button moves to the centered empty state instead) */}

        {gallery.length > 0 && (

          <div className="flex items-center bg-black px-3 sm:px-4 py-3">

            <p className="text-white">
              GALLERY
            </p>

            <button
              type="button"
              disabled={gallery.length >= 3}
              onClick={() => setActivePopup('gallery')}
              className="ml-auto mt-2 hidden h-[40px] w-[40px] rounded-lg  bg-[length:25px] bg-no-repeat bg-center text-white disabled:cursor-not-allowed disabled:opacity-40 hover:bg-[#555555] sm:block"
              style={{ backgroundImage: `url(${icon_add_gallery})` }}
            >
            </button>

          </div>

        )}

        {gallery.length === 0 && (

          <div className="flex min-h-[280px] sm:min-h-[500px] flex-col items-center justify-center gap-2 bg-black p-4">

            <p className="text-sm text-white/50">
              No gallery yet
            </p>

            <p className="text-white">
              Gallery
            </p>

            <button
              type="button"
              onClick={() => setActivePopup('gallery')}
              className="mt-2 h-[40px] w-[40px] rounded-lg text-white bg-cover bg-center "
              style={{ backgroundImage: `url(${icon_add_gallery})` }}
            >
            </button>

          </div>

        )}

        {gallery.length > 0 && (

          <div className="grid min-h-[280px] sm:min-h-[500px] grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 bg-black p-4">

            {gallery.map((image) => (

              <div
                key={image.id}
                className="group relative aspect-square overflow-hidden rounded-lg"
              >

                <img
                  src={image.imageUrl}
                  alt="Gallery"
                  onClick={() => setOpenGalleryImage(image)}
                  className="h-full w-full cursor-pointer object-cover transition-transform duration-200 hover:scale-105"
                />

                {/* DELETE BUTTON */}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDeleteGalleryId(image.id);
                  }}
                  disabled={deletingGalleryImage === image.id}
                  className="absolute right-2 top-2 rounded-lg  px-3 py-1 "
                >
                  <img
                    src={icon_close}
                    alt="Delete"
                    className="h-5 w-5 object-contain"
                />
                    
                </button>

              </div>

            ))}

            {/* Empty slots */}

            {Array.from({
              length: 3 - gallery.length,
            }).map((_, index) => (

              <div
                key={`empty-${index}`}
                className="aspect-square rounded-lg border border-white/5"
              />

            ))}

          </div>

        )}

        </div>

        {/* =========================
            ZOOMED GALLERY IMAGE
        ========================= */}

        {openGalleryImage && (

          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70"
            onClick={() => setOpenGalleryImage(null)}
          >

            <img
              src={openGalleryImage.imageUrl}
              alt="Gallery"
              className="max-h-[80vh] max-w-[80vw] rounded-lg object-contain"
              onClick={(e) => e.stopPropagation()}
            />

          </div>

        )}


        {/* =========================
            DELETE GALLERY IMAGE CONFIRMATION
        ========================= */}

        {confirmDeleteGalleryId !== null && (

          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setConfirmDeleteGalleryId(null);
              }
            }}
          >

            <div className="w-[90vw] max-w-[400px] rounded-xl border border-white/10 bg-black p-6 text-white">

              <h2 className="mb-3 text-xl font-semibold">
                Remove Image?
              </h2>

              <p className="mb-6 text-sm text-white/70">
                Are you sure you want to remove this gallery image? This cannot be undone.
              </p>

              <div className="flex justify-end gap-3">

                <button
                  type="button"
                  onClick={() => setConfirmDeleteGalleryId(null)}
                  disabled={deletingGalleryImage !== null}
                  className="rounded-lg border border-white/20 px-4 py-2 text-white disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (confirmDeleteGalleryId !== null) {
                      handleDeleteGalleryImage(confirmDeleteGalleryId);
                    }
                  }}
                  disabled={deletingGalleryImage !== null}
                  className="rounded-lg bg-white px-4 py-2 text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {deletingGalleryImage !== null
                    ? 'Deleting...'
                    : 'Delete'}
                </button>

              </div>

            </div>

          </div>

        )}


        {/* =========================
            DELETE PR CONFIRMATION
        ========================= */}

        {confirmDeletePrId !== null && (

          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setConfirmDeletePrId(null);
              }
            }}
          >

            <div className="w-[90vw] max-w-[400px] rounded-xl border border-white/10 bg-black p-6 text-white">

              <h2 className="mb-3 text-xl font-semibold">
                Remove PR?
              </h2>

              <p className="mb-6 text-sm text-white/70">
                Are you sure you want to remove this PR from your profile? This cannot be undone.
              </p>

              <div className="flex justify-end gap-3">

                <button
                  type="button"
                  onClick={() => setConfirmDeletePrId(null)}
                  disabled={deletingPrId !== null}
                  className="rounded-lg border border-white/20 px-4 py-2 text-white disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (confirmDeletePrId !== null) {
                      handleDeletePr(confirmDeletePrId);
                    }
                  }}
                  disabled={deletingPrId !== null}
                  className="rounded-lg bg-white px-4 py-2 text-black disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {deletingPrId !== null ? 'Removing...' : 'Remove'}
                </button>

              </div>

            </div>

          </div>

        )}


        {/* =========================
            POPUP
        ========================= */}

        {activePopup && (

          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
            onClick={(e) => {

              // Only close when clicking the dark background
              if (e.target === e.currentTarget) {
                closePopup();
              }

            }}
          >

            <div className="relative flex h-auto max-h-[90vh] w-[92vw] max-w-[500px] flex-col overflow-y-auto rounded-xl border border-white/10 bg-black p-4 sm:p-6">

              {/* CLOSE BUTTON */}

              <button
                type="button"
                onClick={closePopup}
                className="absolute right-3 top-3 sm:right-4 sm:top-4 p-2 text-xl text-white"
              >
                 <img
                    src={icon_close}
                    alt="Close"
                    className="h-6 w-6"
                />
              </button>


              {/* =========================
                  CLOCK / REST TIMER POPUP
              ========================= */}

              {activePopup === 'clock' && (

                <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 text-white">

                  <h2 className="text-xl">
                    Rest Timer
                  </h2>

                  <p className="-mt-4 text-[10px] text-white/30 sm:hidden">
                    Drag up/down on a number to adjust
                  </p>

                  {/* LIVE CLOCK */}

                  <div className="font-mono text-2xl tracking-widest text-lime-400">
                    {formatClockTime(now)}
                  </div>

                  {/* COUNTDOWN -- hover a segment, scroll to adjust
                      just that part (hours / minutes / seconds) */}

                  {(() => {
                    const { hours, minutes, seconds } =
                      secondsToHMS(remainingSeconds);

                    const digitColor =
                      remainingSeconds === 0
                        ? 'text-red-500'
                        : 'text-white';

                    const segmentClass = `select-none rounded-md px-1 sm:px-2 py-1 font-mono text-3xl sm:text-5xl tracking-widest transition-colors ${digitColor} ${
                      timerRunning
                        ? 'cursor-default'
                        : 'cursor-ns-resize hover:bg-white/10'
                    }`;

                    return (
                      <div className="flex items-center">

                        <div
                          ref={hourSegmentRef}
                          title="Scroll to adjust hours"
                          className={segmentClass}
                        >
                          {pad2(hours)}
                        </div>

                        <span
                          className={`font-mono text-3xl sm:text-5xl tracking-widest ${digitColor}`}
                        >
                          :
                        </span>

                        <div
                          ref={minuteSegmentRef}
                          title="Scroll to adjust minutes"
                          className={segmentClass}
                        >
                          {pad2(minutes)}
                        </div>

                        <span
                          className={`font-mono text-3xl sm:text-5xl tracking-widest ${digitColor}`}
                        >
                          :
                        </span>

                        <div
                          ref={secondSegmentRef}
                          title="Scroll to adjust seconds"
                          className={segmentClass}
                        >
                          {pad2(seconds)}
                        </div>

                      </div>
                    );
                  })()}

                  {/* CONTROLS */}

                  <div className="flex items-center gap-3">

                    <button
                      type="button"
                      onClick={handleStartPause}
                      title={timerRunning ? 'Pause' : 'Start'}
                      className="flex h-12 w-12 items-center justify-center rounded-md bg-black text-lg text-black"
                    >
                      <img
                        src={timerRunning ? icon_pause : icon_play}
                        alt={timerRunning ? "Pause" : "Start"}
                        className="h-6 w-6 object-contain"
                    />
                    </button>

                    <button
                      type="button"
                      onClick={handleResetTimer}
                      title="Reset"
                      className="flex h-12 w-12 items-center justify-center rounded-md border border-white/20 text-lg text-white"
                    >
                      <img
                        src={icon_undo}
                        alt="Reset"
                        className="h-6 w-6"
                    />
                    </button>

                  </div>

                  {/* PRESET DURATIONS */}

                  <div className="flex gap-2">

                    {TIMER_PRESETS.map((preset) => (

                      <button
                        key={preset}
                        type="button"
                        disabled={timerRunning}
                        onClick={() => handleSetTimerDuration(preset)}
                        className={`rounded-md px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                          timerDuration === preset
                            ? 'bg-white text-black'
                            : 'bg-white/10 text-white/60'
                        }`}
                      >
                        {preset}s
                      </button>

                    ))}

                  </div>

                </div>

              )}


              {/* =========================
                  PROFILE POPUP
              ========================= */}

              {activePopup === 'profile' && (

                <div className="flex flex-1 flex-col text-white">

                  {/* =========================
                      PROFILE MENU
                  ========================= */}

                  {profileMenu === 'menu' && (

                    <div className="flex flex-1 flex-col">

                      <h2 className="mb-8 text-xl">
                        Profile
                      </h2>

                      <div className="flex flex-col gap-3">

                        <button
                          type="button"
                          onClick={() => setProfileMenu('change')}
                          className="rounded-lg bg-black px-4 py-3 text-white border border-white/10"
                        >
                          Change Profile
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowLogoutPopup(true)}
                          className="rounded-lg bg-white px-4 py-3 text-black"
                        >
                          Logout
                        </button>

                      </div>

                    </div>

                  )}


                  {/* =========================
                      CHANGE PROFILE
                  ========================= */}

                  {profileMenu === 'change' && (

                    <div className="flex min-h-0 flex-1 flex-col mt-[30px]">

                      <div className="mb-6 flex items-center">

                       

                        <h2 className="text-xl">
                          Change Profile Picture
                        </h2>

                      </div>


                      {/* IMAGE PREVIEW */}

                      <div className="flex justify-center">

                        <div className="h-[180px] w-[180px] overflow-hidden rounded-xl border border-white/10">

                          {profileImagePreview ? (

                            <img
                              src={profileImagePreview}
                              alt="New profile preview"
                              className="h-full w-full object-cover"
                            />

                          ) : profileImage ? (

                            <img
                              src={profileImage}
                              alt="Current profile"
                              className="h-full w-full object-cover"
                            />

                          ) : (

                            <div className="flex h-full w-full items-center justify-center bg-white/5 text-sm text-white/50">
                              No Image
                            </div>

                          )}

                        </div>

                      </div>


                      {/* FILE INPUT */}

                      <label
                        htmlFor="profile-image"
                        className="mt-6 cursor-pointer rounded-lg bg-black px-4 py-3 text-center text-white border border-white/10 mb-[10px]"
                      >
                        Choose Image
                      </label>

                      <input
                        id="profile-image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleProfileImageChange}
                        className="hidden"
                      />


                      {/* SAVE BUTTON */}

                      <button
                        type="button"
                        disabled={!selectedProfileImage || uploadingImage}
                        onClick={() => setShowSaveProfilePopup(true)}
                        className="mt-auto rounded-lg bg-white px-4 py-3 text-black disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {uploadingImage
                          ? 'Uploading...'
                          : 'Save Changes'}
                      </button>

                    </div>

                  )}

                </div>

              )}
              {showSaveProfilePopup && (

                <div
                  className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setShowSaveProfilePopup(false);
                    }
                  }}
                >

                  <div className="w-[90vw] max-w-[400px] rounded-xl border border-white/10 bg-black p-6 text-white">

                    <h2 className="mb-3 text-xl font-semibold">
                      Save Changes?
                    </h2>

                    <p className="mb-6 text-sm text-white/70">
                      Do you want to save this new profile picture?
                    </p>

                    <div className="flex justify-end gap-3">

                      <button
                        type="button"
                        onClick={handleCancelProfileImage}
                        className="rounded-lg border border-white/20 px-4 py-2 text-white"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveProfileImage}
                        disabled={uploadingImage}
                        className="rounded-lg bg-[#c6ff3d] px-4 py-2 text-black disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {uploadingImage ? 'Saving...' : 'Save Changes'}
                      </button>

                    </div>

                  </div>

                </div>

              )}

              {showLogoutPopup && (
                <div
                  className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setShowLogoutPopup(false);
                    }
                  }}
                >
                  <div className="w-[90vw] max-w-[400px] rounded-xl border border-white/10 bg-black p-6 text-white">

                    <h2 className="mb-3 text-xl font-semibold">
                      Logout?
                    </h2>

                    <p className="mb-6 text-sm text-white/70">
                      Are you sure you want to logout?
                    </p>

                    <div className="flex justify-end gap-3">

                      <button
                        type="button"
                        onClick={() => setShowLogoutPopup(false)}
                        disabled={loggingOut}
                        className="rounded-lg border border-white/20 px-4 py-2 text-white disabled:opacity-40"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="rounded-lg bg-white px-4 py-2 text-black disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {loggingOut ? 'Logging out...' : 'Logout'}
                      </button>

                    </div>

                  </div>
                </div>
              )}


              {/* =========================
                  CREATE / EDIT WORKOUT POPUP
              ========================= */}

              {(activePopup === 'workout' || activePopup === 'workoutEdit') && (

                <div className="flex min-h-0 flex-1 flex-col text-white">

                  <h2 className="mb-4 text-xl">
                    {editingWorkout ? 'Edit Workout' : 'Create Workout'}
                  </h2>


                  {/* WORKOUT NAME */}

                  <input
                    type="text"
                    placeholder="Workout name"
                    value={workoutName}
                    onChange={(e) =>
                      setWorkoutName(e.target.value)
                    }
                    className="mb-4 rounded-lg border border-white/20 bg-black px-3 py-2 text-white"
                  />


                  {/* ADD EXERCISE */}

                  <button
                    type="button"
                    onClick={() => {
                      setExercises((prev) => [
                        ...prev,
                        {
                          id: 0,
                          name: '',
                          sets: [],
                        },
                      ]);
                    }}
                    className="mb-4 rounded-lg bg-[#1B1B1B] text-white border border-white/10 px-4 py-2"
                  >
                    Add Exercise
                  </button>


                  {/* EXERCISE LIST */}

                  <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-2">

                    {exercises.map((exercise, index) => (

                      <div
                        key={index}
                        className="flex gap-2"
                      >

                        <input
                          type="text"
                          placeholder={`Exercise ${index + 1}`}
                          value={exercise.name}
                          onChange={(e) => {
                            setExercises((prev) =>
                              prev.map((ex, i) =>
                                i === index
                                  ? {
                                      ...ex,
                                      name: e.target.value,
                                    }
                                  : ex,
                              ),
                            );
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-white/20 bg-black px-3 py-2 text-white"
                        />


                        <button
                          type="button"
                          onClick={() => {

                            setExercises((prev) =>
                              prev.filter(
                                (_, i) => i !== index,
                              ),
                            );

                          }}
                          className="rounded-lg bg-transparent text-red-500 px-3"
                        >
                          <img
                        src={icon_delete}
                        alt="Reset"
                        className="h-6 w-6"
                        />
                        </button>

                      </div>

                    ))}

                  </div>


                  {/* SAVE BUTTON */}

                  <button
                    type="button"
                    onClick={saveWorkout}
                    disabled={workoutSaving}
                    className="mt-4 rounded-lg bg-[#c6ff3d] px-4 py-3 text-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {workoutSaving
                      ? 'Saving...'
                      : editingWorkout
                        ? 'Save Changes'
                        : 'Save Workout'}
                  </button>

                </div>

              )}


              {/* =========================
                  WORKOUT DETAIL POPUP
              ========================= */}

              {activePopup === 'workoutDetail' &&
                selectedWorkout && (

                <div className="flex min-h-0 flex-1 flex-col text-white mt-[30px]">

                  {/* HEADER */}

                  <div className="flex shrink-0 flex-wrap items-center gap-2">

                    <h2 className="mr-auto text-xl sm:text-2xl font-semibold">
                      {selectedWorkout.name}
                    </h2>

                    <button
                      type="button"
                      onClick={() =>
                        setShowDeleteWorkoutPopup(true)
                      }
                      className="rounded-lg bg-white text-black px-4 py-2 text-sm "
                    >
                      Delete
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setWorkoutName(
                          selectedWorkout.name,
                        );

                        setExercises(
                          selectedWorkout.exercises,
                        );

                        setActivePopup(
                          'workoutEdit',
                        );
                      }}
                      className="rounded-lg border border-white/20 px-4 py-2 text-sm"
                    >
                      Edit
                    </button>
                  </div>


                  {/* SCROLLABLE EXERCISES */}

                  <div className="mt-6 min-h-0 flex-1 overflow-y-auto pr-2">

                    <div className="space-y-10">

                      {selectedWorkout.exercises.map(
                        (exercise) => (

                        <div key={exercise.id}>

                          {/* EXERCISE */}

                          <div className="mb-3 flex items-center">

                            <h3 className="text-lg font-medium">
                              {exercise.name}
                            </h3>

                            <button
                              type="button"
                              onClick={() =>
                                addSet(exercise.id)
                              }
                              className="ml-3 flex h-7 w-7 items-center justify-center rounded-md bg-white text-black"
                            >
                              +
                            </button>

                          </div>


                          {/* TABLE */}

                          <div className="overflow-hidden rounded-lg border border-white/10">

                            <div className="grid grid-cols-[44px_1fr_1fr_58px] border-b border-white/10 bg-white/5 text-xs text-white/50">

                              <div className="px-3 py-2">
                                Sets
                              </div>

                              <div className="px-3 py-2">
                                Weight
                              </div>

                              <div className="px-3 py-2">
                                Reps
                              </div>

                              <div />

                            </div>


                            {exercise.sets.length === 0 ? (

                              <div className="px-3 py-5 text-sm text-white/30">
                                No sets yet. Press + to add one.
                              </div>

                            ) : (

                              exercise.sets.map(
                                (set, index) => (

                                <div
                                  key={set.id}
                                  className="grid grid-cols-[44px_1fr_1fr_58px] items-center border-b border-white/5 last:border-b-0"
                                >

                                  {/* SET */}

                                  <div className="px-3 py-3 text-sm text-white/70">
                                    {index + 1}
                                  </div>


                                  {/* WEIGHT */}

                                  <div className="px-3 py-2">

                                    <input
                                      type="number"
                                      min="1"
                                      max="1000"
                                      step="0.1"
                                      value={
                                        weightDrafts[
                                          setDraftKey(exercise.id, set.id)
                                        ] ?? String(set.weight)
                                      }
                                      onChange={(e) => {
                                        // Store whatever was typed,
                                        // as-is -- including empty or
                                        // partial values like "" or
                                        // "3.". This is what lets you
                                        // clear the field and retype
                                        // instead of it snapping back
                                        // to the old value. It's
                                        // validated and committed on
                                        // blur instead.
                                        const key = setDraftKey(
                                          exercise.id,
                                          set.id,
                                        );

                                        setWeightDrafts((prev) => ({
                                          ...prev,
                                          [key]: e.target.value,
                                        }));
                                      }}
                                      onBlur={() => {
                                        const key = setDraftKey(
                                          exercise.id,
                                          set.id,
                                        );

                                        const raw = weightDrafts[key];

                                        if (raw !== undefined) {
                                          const value = Number(raw);

                                          if (
                                            raw.trim() !== '' &&
                                            !Number.isNaN(value)
                                          ) {
                                            const clamped = Math.min(
                                              1000,
                                              Math.max(1, value),
                                            );

                                            updateLocalSet(
                                              exercise.id,
                                              set.id,
                                              'weight',
                                              clamped,
                                            );
                                          }

                                          setWeightDrafts((prev) => {
                                            const next = { ...prev };
                                            delete next[key];
                                            return next;
                                          });
                                        }
                                      }}
                                      onWheel={(e) => {
                                        // Restore scroll-to-adjust:
                                        // without this the input is
                                        // just inert inside a
                                        // scrollable list, since the
                                        // wheel event otherwise just
                                        // scrolls the container.
                                        e.preventDefault();

                                        const delta =
                                          e.deltaY < 0 ? 0.1 : -0.1;

                                        const nextValue = Math.min(
                                          1000,
                                          Math.max(
                                            1,
                                            Math.round(
                                              (set.weight + delta) * 10,
                                            ) / 10,
                                          ),
                                        );

                                        updateLocalSet(
                                          exercise.id,
                                          set.id,
                                          'weight',
                                          nextValue,
                                        );

                                        // Drop any in-progress draft so
                                        // the display follows the
                                        // wheel-adjusted value.
                                        const key = setDraftKey(
                                          exercise.id,
                                          set.id,
                                        );

                                        setWeightDrafts((prev) => {
                                          if (!(key in prev)) {
                                            return prev;
                                          }

                                          const next = { ...prev };
                                          delete next[key];
                                          return next;
                                        });
                                      }}
                                      className="w-full rounded-md border border-white/10 bg-black px-2 py-2 text-sm text-white outline-none focus:border-blue-500"
                                    />

                                  </div>


                                  {/* REPS */}

                                  <div className="px-3 py-2">

                                    <input
                                      type="number"
                                      min="1"
                                      max="1000"
                                      step="1"
                                      value={
                                        repsDrafts[
                                          setDraftKey(exercise.id, set.id)
                                        ] ?? String(set.reps)
                                      }
                                      onChange={(e) => {
                                        const key = setDraftKey(
                                          exercise.id,
                                          set.id,
                                        );

                                        setRepsDrafts((prev) => ({
                                          ...prev,
                                          [key]: e.target.value,
                                        }));
                                      }}
                                      onBlur={() => {
                                        const key = setDraftKey(
                                          exercise.id,
                                          set.id,
                                        );

                                        const raw = repsDrafts[key];

                                        if (raw !== undefined) {
                                          const value = Number(raw);

                                          if (
                                            raw.trim() !== '' &&
                                            !Number.isNaN(value)
                                          ) {
                                            const clamped = Math.min(
                                              1000,
                                              Math.max(
                                                1,
                                                Math.round(value),
                                              ),
                                            );

                                            updateLocalSet(
                                              exercise.id,
                                              set.id,
                                              'reps',
                                              clamped,
                                            );
                                          }

                                          setRepsDrafts((prev) => {
                                            const next = { ...prev };
                                            delete next[key];
                                            return next;
                                          });
                                        }
                                      }}
                                      onWheel={(e) => {
                                        e.preventDefault();

                                        const delta =
                                          e.deltaY < 0 ? 1 : -1;

                                        const nextValue = Math.min(
                                          1000,
                                          Math.max(1, set.reps + delta),
                                        );

                                        updateLocalSet(
                                          exercise.id,
                                          set.id,
                                          'reps',
                                          nextValue,
                                        );

                                        const key = setDraftKey(
                                          exercise.id,
                                          set.id,
                                        );

                                        setRepsDrafts((prev) => {
                                          if (!(key in prev)) {
                                            return prev;
                                          }

                                          const next = { ...prev };
                                          delete next[key];
                                          return next;
                                        });
                                      }}
                                      className="w-full rounded-md border border-white/10 bg-black px-2 py-2 text-sm text-white outline-none focus:border-blue-500"
                                    />

                                  </div>


                                  {/* REMOVE */}

                                  <div className="px-2">

                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeSet(
                                          exercise.id,
                                          set,
                                        )
                                      }
                                      className="text-xs text-red-400 hover:text-red-300"
                                    >
                                      Remove
                                    </button>

                                  </div>

                                </div>

                              ))

                            )}

                          </div>

                        </div>

                      ))}

                    </div>

                  </div>


                  {/* FIXED SAVE */}

                  <div className="shrink-0 border-t border-white/10 bg-black pt-4">

                    <button
                      type="button"
                      onClick={saveWorkoutSets}
                      disabled={setSaving}
                      className="w-full rounded-lg bg-[#c6ff3d] px-4 py-3 text-black disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {setSaving
                        ? 'Saving...'
                        : 'Save Changes'}
                    </button>

                  </div>

                </div>

              )}

              {/* =========================
                  GALLERY POPUP
              ========================= */}

              {activePopup === 'gallery' && (

                <div className="flex min-h-0 flex-1 flex-col text-white">

                  <h2 className="mb-6 text-xl">
                    Add Gallery Image
                  </h2>

                  {/* PREVIEW */}

                  <div className="flex justify-center">

                    <div className="h-[250px] w-[250px] overflow-hidden rounded-xl border border-white/10">

                      {galleryPreview ? (

                        <img
                          src={galleryPreview}
                          alt="Gallery preview"
                          className="h-full w-full object-cover"
                        />

                      ) : (

                        <div className="flex h-full w-full items-center justify-center bg-white/5 text-white/40">
                          No image selected
                        </div>

                      )}

                    </div>

                  </div>


                  {/* FILE INPUT */}

                  <label
                    htmlFor="gallery-image"
                    className="mt-6 cursor-pointer rounded-lg bg-black border border-white/10 px-4 py-3 text-center text-white"
                  >
                    Choose Image
                  </label>

                  <input
                    id="gallery-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleGalleryImageChange}
                    className="hidden"
                  />


                  {/* IMAGE COUNT */}

                  <p className="mt-3 text-center text-sm text-white/50">
                    {gallery.length} / 3 images
                  </p>


                  {/* SAVE */}

                  <button
                    type="button"
                    disabled={
                      !selectedGalleryImage ||
                      uploadingGalleryImage ||
                      gallery.length >= 3
                    }
                    onClick={handleSaveGalleryImage}
                    className="mt-auto rounded-lg bg-[#c6ff3d] px-4 py-3 text-black disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {uploadingGalleryImage
                      ? 'Uploading...'
                      : 'Add Image'}
                  </button>

                </div>

              )}

              {/* =========================
                  PR POPUP (own showcased personal records, max 5)
              ========================= */}

              {activePopup === 'pr' && (

                <div className="flex min-h-0 flex-1 flex-col text-white">

                  <h2 className="mb-2 text-xl">
                    Personal Records
                  </h2>

                  <p className="mb-4 text-xs text-white/40">
                    Showcase up to 5 PRs. These appear as badges on your profile -- only you can manage them here.
                  </p>

                  {prError && (
                    <p className="mb-3 text-sm text-red-400" role="alert">
                      {prError}
                    </p>
                  )}

                  {/* EXISTING PRS */}

                  <div className="mb-6 min-h-0 space-y-2 overflow-y-auto pr-1">

                    {prs.length === 0 ? (

                      <p className="text-sm text-white/40">
                        No PRs yet. Add one below.
                      </p>

                    ) : (

                      [...prs]
                        .sort((a, b) => a.slot - b.slot)
                        .map((pr) => (

                        <div
                          key={pr.id}
                          className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2"
                        >

                          <div>
                            <p className="text-sm font-medium">
                              {pr.exerciseName}
                            </p>
                            <p className="text-xs text-white/40">
                              {pr.weight}{pr.unit} x {pr.reps}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setConfirmDeletePrId(pr.id)}
                            disabled={deletingPrId === pr.id}
                            className="rounded-md border border-red-500/30 px-3 py-1.5 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                          >
                            Remove
                          </button>

                        </div>

                      ))

                    )}

                  </div>


                  {/* CREATE FORM */}

                  {prs.length < 5 ? (

                    <div className="mt-auto flex flex-col gap-3 border-t border-white/10 pt-4">

                      <input
                        type="text"
                        placeholder="Exercise name (e.g. Squat)"
                        value={prExerciseName}
                        onChange={(e) => setPrExerciseName(e.target.value)}
                        className="rounded-lg border border-white/20 bg-black px-3 py-2 text-white"
                      />

                      <div className="flex gap-2">

                        <input
                          type="number"
                          min="0.1"
                          step="0.1"
                          placeholder="Weight"
                          value={prWeight}
                          onChange={(e) => setPrWeight(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-white/20 bg-black px-3 py-2 text-white"
                        />

                        <div className="flex rounded-lg border border-white/20 p-1">
                          {(['kg', 'lb'] as const).map((unit) => (
                            <button
                              key={unit}
                              type="button"
                              onClick={() => setPrUnit(unit)}
                              className={`rounded-md px-3 py-1 text-sm transition ${
                                prUnit === unit
                                  ? 'bg-[#c6ff3d] text-black'
                                  : 'text-white/60'
                              }`}
                            >
                              {unit}
                            </button>
                          ))}
                        </div>

                      </div>

                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Reps"
                        value={prReps}
                        onChange={(e) => setPrReps(e.target.value)}
                        className="rounded-lg border border-white/20 bg-black px-3 py-2 text-white"
                      />

                      <button
                        type="button"
                        onClick={handleCreatePr}
                        disabled={prSaving}
                        className="rounded-lg bg-[#c6ff3d] px-4 py-3 text-black disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {prSaving ? 'Saving...' : 'Add PR'}
                      </button>

                    </div>

                  ) : (

                    <p className="mt-auto border-t border-white/10 pt-4 text-center text-sm text-white/40">
                      Maximum of 5 PRs reached. Remove one to add another.
                    </p>

                  )}

                </div>

              )}

              {/* =========================
                  FRIENDS POPUP (Friends / Requests / Search Friends / Find People)
              ========================= */}

              {activePopup === 'friends' && (

                <div className="flex min-h-0 flex-1 flex-col text-white">

                  <h2 className="mb-4 text-xl">
                    Friends
                  </h2>

                  {/* TABS */}

                  <div className="mb-4 flex gap-1 rounded-lg border border-white/10 p-1">

                    {(
                      [
                        ['friends', 'Friends'],
                        ['requests', `Requests${pendingCount > 0 ? ` (${pendingCount})` : ''}`],
                        ['searchFriends', 'Search Friends'],
                        ['searchUsers', 'Find People'],
                      ] as const
                    ).map(([key, label]) => (

                      <button
                        key={key}
                        type="button"
                        onClick={() => setFriendsTab(key)}
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs transition ${
                          friendsTab === key
                            ? 'bg-[#c6ff3d] text-black'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>

                    ))}

                  </div>

                  {searchError && (
                    <p className="mb-3 text-sm text-red-400" role="alert">
                      {searchError}
                    </p>
                  )}

                  {friendsError && (
                    <p className="mb-3 text-sm text-red-400" role="alert">
                      {friendsError}
                    </p>
                  )}

                  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">

                    {/* =========================
                        FRIENDS LIST
                    ========================= */}

                    {friendsTab === 'friends' && (

                      loadingFriends ? (

                        <p className="text-sm text-white/40">
                          Loading friends...
                        </p>

                      ) : friends.length === 0 ? (

                        <p className="text-sm text-white/40">
                          No friends yet. Use "Find People" to search.
                        </p>

                      ) : (

                        friends.map((friend) => (

                          <button
                            key={friend.id}
                            type="button"
                            onClick={() => openFriendProfile(friend.id)}
                            className="flex w-full items-center gap-3 rounded-lg border border-white/10 px-3 py-2 text-left transition hover:border-white/30"
                          >

                            <div className="relative shrink-0">
                              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sm text-white/60">
                                {(friend.displayName || friend.username)
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                              {friend.isOnline && (
                                <OnlineDot variant="avatar" />
                              )}
                            </div>

                            <div>
                              <p className="text-sm font-medium">
                                {friend.displayName || friend.username}
                              </p>
                              <p className="text-xs text-white/40">
                                @{friend.username}
                              </p>
                            </div>

                          </button>

                        ))

                      )

                    )}

                    {/* =========================
                        PENDING REQUESTS
                    ========================= */}

                    {friendsTab === 'requests' && (

                      loadingRequests ? (

                        <p className="text-sm text-white/40">
                          Loading requests...
                        </p>

                      ) : pendingRequests.length === 0 ? (

                        <p className="text-sm text-white/40">
                          No pending friend requests.
                        </p>

                      ) : (

                        pendingRequests.map((request) => (

                          <div
                            key={request.id}
                            className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2"
                          >

                            <div>
                              <p className="text-sm font-medium">
                                {request.requester.displayName ||
                                  request.requester.username}
                              </p>
                              <p className="text-xs text-white/40">
                                @{request.requester.username}
                              </p>
                            </div>

                            <div className="flex gap-2">

                              <button
                                type="button"
                                onClick={() => handleAcceptRequest(request.id)}
                                disabled={requestActionId === request.id}
                                className="rounded-md bg-[#c6ff3d] px-3 py-1.5 text-xs text-black disabled:opacity-50"
                              >
                                Accept
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRejectRequest(request.id)}
                                disabled={requestActionId === request.id}
                                className="rounded-md border border-white/20 px-3 py-1.5 text-xs text-white disabled:opacity-50"
                              >
                                Decline
                              </button>

                            </div>

                          </div>

                        ))

                      )

                    )}

                    {/* =========================
                        SEARCH FRIENDS ONLY
                    ========================= */}

                    {friendsTab === 'searchFriends' && (

                      <>

                        <div className="relative mb-3">
                          <SearchIcon
                            size={16}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
                          />
                          <input
                            type="text"
                            autoFocus
                            placeholder="Search your friends..."
                            value={friendSearchQuery}
                            onChange={(e) => setFriendSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSearchFriends();
                              }
                            }}
                            className="w-full rounded-lg border border-white/10 bg-black py-2 pl-9 pr-3 text-white outline-none focus:border-[#c6ff3d]/50"
                          />
                        </div>

                        {searchingFriends ? (

                          <p className="text-sm text-white/40">
                            Searching...
                          </p>

                        ) : friendSearchResults.length === 0 ? (

                          <p className="text-sm text-white/40">
                            {friendSearchQuery.trim()
                              ? 'No friends found.'
                              : 'Type a name to search your friends.'}
                          </p>

                        ) : (

                          friendSearchResults.map((user) => (

                            <button
                              key={user.id}
                              type="button"
                              onClick={() => openFriendProfile(user.id)}
                              className="flex w-full items-center justify-between rounded-lg border border-white/10 px-3 py-2 text-left transition hover:border-white/30"
                            >

                              <div>
                                <p className="flex items-center gap-1.5 text-sm font-medium">
                                  {user.displayName || user.username}
                                  {user.isOnline && <OnlineDot />}
                                </p>
                                <p className="text-xs text-white/40">
                                  @{user.username}
                                </p>
                              </div>

                            </button>

                          ))

                        )}

                      </>

                    )}

                    {/* =========================
                        SEARCH EVERYONE ELSE (NOT FRIENDS)
                    ========================= */}

                    {friendsTab === 'searchUsers' && (

                      <>

                        <div className="relative mb-3">
                          <SearchIcon
                            size={16}
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
                          />
                          <input
                            type="text"
                            autoFocus
                            placeholder="Search by username..."
                            value={userSearchQuery}
                            onChange={(e) => setUserSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSearchUsers();
                              }
                            }}
                            className="w-full rounded-lg border border-white/10 bg-black py-2 pl-9 pr-3 text-white outline-none focus:border-[#c6ff3d]/50"
                          />
                        </div>

                        {searchingUsers ? (

                          <p className="text-sm text-white/40">
                            Searching...
                          </p>

                        ) : userSearchResults.length === 0 ? (

                          <p className="text-sm text-white/40">
                            {userSearchQuery.trim()
                              ? 'No users found.'
                              : 'Type a username to find people.'}
                          </p>

                        ) : (

                          userSearchResults.map((user) => (

                            <div
                              key={user.id}
                              className="flex items-center justify-between rounded-lg border border-white/10 px-3 py-2"
                            >

                              <div>
                                <p className="text-sm font-medium">
                                  {user.displayName || user.username}
                                </p>
                                <p className="text-xs text-white/40">
                                  @{user.username}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleAddFriend(user.id)}
                                disabled={
                                  addingFriendId === user.id ||
                                  user.relationship === 'REQUEST_SENT' ||
                                  user.relationship === 'REQUEST_RECEIVED'
                                }
                                className="rounded-md bg-white/10 px-3 py-1.5 text-xs text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {user.relationship === 'REQUEST_SENT'
                                  ? 'Sent'
                                  : user.relationship === 'REQUEST_RECEIVED'
                                    ? 'Respond'
                                    : addingFriendId === user.id
                                      ? 'Sending...'
                                      : 'Add'}
                              </button>

                            </div>

                          ))

                        )}

                      </>

                    )}

                  </div>

                </div>

              )}

              {/* =========================
                  VIEW FRIEND PROFILE POPUP (READ-ONLY)
                  Only reachable from Friends / Search Friends tabs.
                  No add-reps / clock controls -- profile pic and
                  gallery images are click-to-zoom like your own
                  gallery, workouts drill into a read-only exercise
                  list, PR badges are public but unmanaged here, and
                  a Remove Friend action lives at the bottom.
              ========================= */}

              {activePopup === 'viewProfile' && (

                <div className="flex min-h-0 flex-1 flex-col text-white">

                  {loadingViewedProfile ? (

                    <p className="text-sm text-white/40">
                      Loading profile...
                    </p>

                  ) : !viewedProfile ? (

                    <p className="text-sm text-white/40">
                      Couldn't load this profile.
                    </p>

                  ) : viewedWorkout ? (

                    /* ===== READ-ONLY WORKOUT DETAIL (inside a friend's workout) ===== */

                    <div className="flex min-h-0 flex-1 flex-col">

                      <button
                        type="button"
                        onClick={() => setViewedWorkout(null)}
                        className="mb-4 flex w-fit items-center gap-1 text-sm text-white/60 transition hover:text-white"
                      >
                        <ChevronLeft size={16} />
                        Back to profile
                      </button>

                      <h3 className="mb-4 text-xl font-semibold">
                        {viewedWorkout.name}
                      </h3>

                      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">

                        {viewedWorkout.exercises.length === 0 ? (

                          <p className="text-sm text-white/30">
                            No exercises in this workout.
                          </p>

                        ) : (

                          viewedWorkout.exercises.map((exercise) => (

                            <div
                              key={exercise.id}
                              className="rounded-lg border border-white/10 px-3 py-2 text-sm"
                            >
                              {exercise.name}
                            </div>

                          ))

                        )}

                      </div>

                    </div>

                  ) : (

                    /* ===== MAIN READ-ONLY PROFILE ===== */

                    <>

                      <div className="mb-4 flex flex-col items-center gap-2">

                        <div className="relative h-[110px] w-[110px] overflow-hidden rounded-xl bg-white/10">

                          {viewedProfile.profileImageMimeType ? (

                            <img
                              src={`${getProfileImageUrl(viewedProfile.id)}?t=${Date.now()}`}
                              alt={viewedProfile.displayName || viewedProfile.username}
                              onClick={() =>
                                setViewedZoomImage(
                                  `${getProfileImageUrl(viewedProfile.id)}?t=${Date.now()}`,
                                )
                              }
                              className="h-full w-full cursor-pointer object-cover transition-transform duration-200 hover:scale-105"
                            />

                          ) : (

                            <div className="flex h-full w-full items-center justify-center text-white/40">
                              No Image
                            </div>

                          )}

                          {viewedProfile.isOnline && (
                            <span
                              title="Online"
                              className="absolute bottom-1 right-1 h-3.5 w-3.5 rounded-full border-2 border-black bg-green-500"
                            />
                          )}

                        </div>

                        <p className="flex items-center gap-1.5 text-lg font-semibold">
                          {viewedProfile.displayName || viewedProfile.username}
                          {viewedProfile.isVerified && (
                            <img src={verified} alt="Verified" className="h-4 w-4" />
                          )}
                        </p>

                        <p className="text-xs text-white/40">
                          @{viewedProfile.username}
                        </p>

                        <p className="text-[10px] text-[#575757]">
                          Joined{' '}
                          {new Date(viewedProfile.createdAt).toLocaleDateString(
                            undefined,
                            { month: 'long', day: 'numeric', year: 'numeric' },
                          )}
                        </p>

                        {viewedProfile.bio && (
                          <p className="text-center text-sm text-white/60">
                            {viewedProfile.bio}
                          </p>
                        )}

                        {/* PUBLIC PR BADGES -- same pr1..pr5 badges as the
                            owner's header, read-only here */}

                       {viewedProfile.prs.length > 0 && (
                        <div className="flex gap-1">
                            {[...viewedProfile.prs]
                            .sort((a, b) => a.slot - b.slot)
                            .slice(0, 5)
                            .map((pr, index) => (
                                <PrBadge
                                key={pr.id}
                                image={PR_IMAGES[index]}
                                exerciseName={pr.exerciseName}
                                weight={pr.weight}
                                unit={pr.unit}
                                reps={pr.reps}
                                />
                            ))}
                        </div>
                        )}

                      </div>

                      <div className="min-h-0 flex-1 overflow-y-auto pr-1">

                        {/* WORKOUTS -- click to drill in, read-only */}

                        <p className="mb-2 text-sm text-white/50">
                          Workouts
                        </p>

                        <div className="mb-4 flex flex-wrap gap-2">

                          {viewedProfile.workouts.length ? (

                            viewedProfile.workouts.map((workout) => (

                              <button
                                key={workout.id}
                                type="button"
                                onClick={() => setViewedWorkout(workout)}
                                className="rounded-md border border-white/10 px-2 py-1 text-xs transition hover:border-white/30"
                              >
                                {workout.name}
                              </button>

                            ))

                          ) : (

                            <p className="text-xs text-white/30">
                              No workouts yet.
                            </p>

                          )}

                        </div>

                        {/* GALLERY -- click to zoom, read-only */}

                        <p className="mb-2 text-sm text-white/50">
                          Gallery
                        </p>

                        <div className="grid grid-cols-3 gap-2">

                          {viewedGallery.length ? (

                            viewedGallery.map((image) => (

                              <div
                                key={image.id}
                                className="aspect-square overflow-hidden rounded-lg bg-white/5"
                              >
                                <img
                                  src={image.imageUrl}
                                  alt="Gallery"
                                  onClick={() => setViewedZoomImage(image.imageUrl)}
                                  className="h-full w-full cursor-pointer object-cover transition-transform duration-200 hover:scale-105"
                                />
                              </div>

                            ))

                          ) : (

                            <p className="text-xs text-white/30">
                              No gallery images.
                            </p>

                          )}

                        </div>

                      </div>

                      {/* REMOVE FRIEND */}

                      <div className="mt-4 shrink-0 border-t border-white/10 pt-4">

                        <button
                          type="button"
                          onClick={() => setShowRemoveFriendConfirm(true)}
                          className="w-full rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-400 transition hover:bg-red-500/10"
                        >
                          Remove Friend
                        </button>

                      </div>

                    </>

                  )}

                </div>

              )}

              {/* =========================
                  ZOOMED VIEWED-PROFILE / GALLERY IMAGE
              ========================= */}

              {viewedZoomImage && (

                <div
                  className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70"
                  onClick={() => setViewedZoomImage(null)}
                >

                  <img
                    src={viewedZoomImage}
                    alt="Zoomed"
                    className="max-h-[80vh] max-w-[80vw] rounded-lg object-contain"
                    onClick={(e) => e.stopPropagation()}
                  />

                </div>

              )}

              {/* =========================
                  REMOVE FRIEND CONFIRMATION
              ========================= */}

              {showRemoveFriendConfirm && viewedProfile && (

                <div
                  className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setShowRemoveFriendConfirm(false);
                    }
                  }}
                >

                  <div className="w-[90vw] max-w-[400px] rounded-xl border border-white/10 bg-black p-6 text-white">

                    <h2 className="mb-3 text-xl font-semibold">
                      Remove Friend?
                    </h2>

                    <p className="mb-6 text-sm text-white/70">
                      Are you sure you want to remove{' '}
                      {viewedProfile.displayName || viewedProfile.username} as
                      a friend? You'll both stop being friends and will need
                      to send a new request to reconnect.
                    </p>

                    <div className="flex justify-end gap-3">

                      <button
                        type="button"
                        onClick={() => setShowRemoveFriendConfirm(false)}
                        disabled={removingFriend}
                        className="rounded-lg border border-white/20 px-4 py-2 text-white disabled:opacity-40"
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleRemoveFriend}
                        disabled={removingFriend}
                        className="rounded-lg bg-red-500 px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {removingFriend ? 'Removing...' : 'Remove'}
                      </button>

                    </div>

                  </div>

                </div>

              )}

            </div>

          </div>

        )}

        

        {/* =========================
            DELETE WORKOUT CONFIRMATION
        ========================= */}

        {showDeleteWorkoutPopup && selectedWorkout && (

          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowDeleteWorkoutPopup(false);
              }
            }}
          >

            <div className="w-[90vw] max-w-[400px] rounded-xl border border-white/10 bg-black p-6 text-white">

              <h2 className="mb-3 text-xl font-semibold">
                Delete Workout?
              </h2>

              <p className="mb-6 text-sm text-white/70">
                Are you sure you want to delete "
                {selectedWorkout.name}"?
                This cannot be undone.
              </p>

              <div className="flex justify-end gap-3">

                <button
                  type="button"
                  onClick={() =>
                    setShowDeleteWorkoutPopup(false)
                  }
                  className="rounded-lg border border-white/20 px-4 py-2"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleDeleteWorkout}
                  className="rounded-lg bg-white px-4 py-2 text-black"
                >
                  Delete
                </button>

              </div>

            </div>

          </div>

        )}

        {/* =========================
            MOBILE BOTTOM NAV
            Only the four action buttons requested: Add Workout,
            Add Gallery, Friends (with request badge), and PR. The
            profile/scroll-to-section buttons that used to live here
            were removed -- the ellipsis (profile menu) now lives in
            a fixed top-right button instead (see above), and there's
            no separate "jump to section" affordance on mobile
            anymore. Desktop is unaffected; this bar only renders
            below the sm breakpoint.
        ========================= */}

        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around overflow-x-auto border-t border-white/10 bg-black/95 backdrop-blur-md px-1 py-2 sm:hidden">

          <button
            type="button"
            onClick={openWorkoutPopup}
            className="flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-white/60 transition hover:text-white"
          >
            <img
              src={icon_add}
              alt=""
              className="h-[22px] w-[22px] object-contain"
            />
            <span className="text-[9px]">Workout</span>
          </button>

          <button
            type="button"
            disabled={gallery.length >= 3}
            onClick={() => setActivePopup('gallery')}
            className="flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-white/60 transition hover:text-white disabled:opacity-30"
          >
            <img
              src={icon_add_gallery}
              alt=""
              className="h-[22px] w-[22px] object-contain"
            />
            <span className="text-[9px]">Gallery</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFriendsTab('friends');
              setActivePopup('friends');
            }}
            className="relative flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-white/60 transition hover:text-white"
          >
            <UsersIcon size={20} />
            <span className="text-[9px]">Friends</span>
            {pendingCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                {pendingCount > 9 ? '9+' : pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActivePopup('pr')}
            className="flex flex-col items-center gap-1 rounded-lg px-3 py-1.5 text-white/60 transition hover:text-white"
          >
            <Trophy size={20} />
            <span className="text-[9px]">PR</span>
          </button>

        </div>

      </div>

    </div>
  );
}

export default Profile1;
