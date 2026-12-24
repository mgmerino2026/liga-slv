import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Gamepad2,
  KeyRound,
  Link2,
  Mail,
  MessageSquareQuote,
  Phone,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Unlink,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import DivisionBadge from './DivisionBadge';
import Flag from './Flag';
import WhatsAppIcon from './WhatsAppIcon';
import { DIVISION_OPTIONS, normalizeDivision } from '../lib/divisions';
import { formatLeagueOptionLabel, isUltimateTeamLeague } from '../lib/gameEditions';
import { compressAvatarDataUrl } from '../lib/imageCompression';
import { BASE_PLAYER_OVR, formatFormLabel, formatFormLetter } from '../lib/stats';
import {
  isValidE164Phone,
  isValidEmail,
  normalizeE164Phone,
  normalizeEmail,
} from '../lib/supabase';
import {
  TIMEZONE_OPTIONS,
  detectLocalTimezone,
  getShortTimezoneLabel,
  normalizeTimezone,
} from '../lib/timezones';
import { buildLeagueWhatsAppMessage, buildWhatsAppUrl } from '../lib/whatsapp';
import { buildBilingualClaimMessage, buildClaimMailtoUrl } from '../lib/claimInvite';

const COLOR_PRESETS = [
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
  '#6366f1',
  '#14b8a6',
  '#84cc16',
];

const PLATFORM_OPTIONS = [
  { value: 'PlayStation', label: 'PlayStation' },
  { value: 'Xbox', label: 'Xbox' },
  { value: 'Computer', label: 'Computer (PC)' },
  { value: 'Nintendo Switch', label: 'Nintendo Switch' },
  { value: 'Mobile', label: 'Mobile' },
  { value: 'Other', label: 'Other' },
];

function displayPlatform(platform) {
  if (!platform) return 'PlayStation';
  if (platform === 'PC') return 'Computer (PC)';
  return platform;
}

function normalizePlatformValue(platform) {
  if (platform === 'PC') return 'Computer';
  return PLATFORM_OPTIONS.some((opt) => opt.value === platform) ? platform : 'PlayStation';
}

function splitNameFallback(displayName = '') {
  const cleaned = String(displayName || '')
    .replace(/\s*\(admin\)\s*/i, '')
    .trim();
  if (!cleaned) return { firstName: '', lastName: '' };
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

const EMPTY_DRAFT = {
  platform: 'PlayStation',
  division: '',
  gamertag: '',
  firstName: '',
  lastName: '',
  displayName: '',
  email: '',
  discordUsername: '',
  twitchUsername: '',
  quote: '',
  phone: '',
  role: 'player',
  country: 'SV',
  timezone: 'America/El_Salvador',
  rating: BASE_PLAYER_OVR,
  color: '#10b981',
  avatarUrl: '',
};

export function MembersDirectory({
  members,
  standings,
  honorsByMemberId = {},
  leagues = [],
  activeLeague = null,
  leagueName = 'Liga Salvadoreña',
  leagueId = 'lg1',
  isAdmin,
  isRegisteredUser = false,
  currentUser,
  lang,
  isLight,
  surfaceBg,
  mutedText,
  onInspectMember,
  onUpdateMemberProfile,
  onCreateMemberProfile,
  onDeleteMemberProfile,
  onUnlinkMemberAccount,
  onCopyClaimLink,
  onUpdatePassword,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [rosterScope, setRosterScope] = useState(() => activeLeague?.id || leagueId || 'all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [divisionFilter, setDivisionFilter] = useState('all'); // 'all' | '1' | '2' | 'none'
  const [claimFilter, setClaimFilter] = useState('all'); // 'all' | 'claimed' | 'unclaimed'
  const [editingMember, setEditingMember] = useState(null); // member object or { isNew: true }
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [enrollInActiveLeague, setEnrollInActiveLeague] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [formError, setFormError] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const avatarInputRef = useRef(null);

  // Sync roster scope when active tournament switches
  useEffect(() => {
    if (activeLeague?.id) {
      setRosterScope(activeLeague.id);
    }
  }, [activeLeague?.id]);

  const scopedLeague = useMemo(() => {
    if (rosterScope === 'all') return null;
    return (
      (leagues || []).find((lg) => lg.id === rosterScope) ||
      (activeLeague?.id === rosterScope ? activeLeague : null) ||
      null
    );
  }, [rosterScope, leagues, activeLeague]);

  const rosterBaseMembers = useMemo(() => {
    const activeMembers = (members || []).filter((m) => m.id !== 'm0');
    if (!scopedLeague) return activeMembers;
    const rosterSet = new Set((scopedLeague.memberIds || []).map(String));
    return activeMembers.filter((m) => rosterSet.has(String(m.id)));
  }, [members, scopedLeague]);

  const { claimedCount, unclaimedCount, div1Count, div2Count } = useMemo(() => {
    let claimed = 0;
    let unclaimed = 0;
    let div1 = 0;
    let div2 = 0;
    for (const m of rosterBaseMembers) {
      if (m.authUserId) claimed += 1;
      else unclaimed += 1;
      const div = normalizeDivision(m.division);
      if (div === '1') div1 += 1;
      else if (div === '2') div2 += 1;
    }
    return {
      claimedCount: claimed,
      unclaimedCount: unclaimed,
      div1Count: div1,
      div2Count: div2,
    };
  }, [rosterBaseMembers]);

  const visibleMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rosterBaseMembers
      .filter((m) => {
        if (roleFilter === 'admin' && m.role !== 'admin') return false;
        if (roleFilter === 'player' && m.role === 'admin') return false;
        const memberDiv = normalizeDivision(m.division);
        if (divisionFilter === '1' && memberDiv !== '1') return false;
        if (divisionFilter === '2' && memberDiv !== '2') return false;
        if (divisionFilter === 'none' && memberDiv !== '') return false;
        if (claimFilter === 'claimed' && !m.authUserId) return false;
        if (claimFilter === 'unclaimed' && m.authUserId) return false;
        if (!q) return true;
        return (
          m.gamertag.toLowerCase().includes(q) ||
          (m.firstName || '').toLowerCase().includes(q) ||
          (m.lastName || '').toLowerCase().includes(q) ||
          (m.displayName || '').toLowerCase().includes(q) ||
          (isAdmin && (m.email || '').toLowerCase().includes(q)) ||
          (m.platform || '').toLowerCase().includes(q) ||
          (m.discordUsername || '').toLowerCase().includes(q) ||
          (m.twitchUsername || '').toLowerCase().includes(q)
        );
      });
  }, [rosterBaseMembers, searchQuery, roleFilter, divisionFilter, claimFilter, isAdmin]);

  const buildClaimLink = (memberId) => {
    const base =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://www.ligaslv.com';
    return `${base}/?join=${encodeURIComponent(leagueId || 'lg1')}&claim=${encodeURIComponent(memberId)}`;
  };

  const openEditModal = (member) => {
    setFormError('');
    setConfirmDeleteId(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setPasswordSuccess('');
    setEditingMember(member);
    const fallbackNames = splitNameFallback(member.displayName);
    setDraft({
      platform: normalizePlatformValue(member.platform),
      division: normalizeDivision(member.division),
      gamertag: member.gamertag || '',
      firstName: member.firstName || fallbackNames.firstName,
      lastName: member.lastName || fallbackNames.lastName,
      displayName: member.displayName || '',
      email: member.email || '',
      discordUsername: member.discordUsername || '',
      twitchUsername: member.twitchUsername || '',
      quote: member.quote || '',
      phone: member.phone || '',
      role: member.role === 'admin' ? 'admin' : 'player',
      country: member.country === 'US' || member.country === 'HN' ? member.country : 'SV',
      timezone: normalizeTimezone(member.timezone, member.country),
      rating: BASE_PLAYER_OVR,
      color: member.color || '#10b981',
      avatarUrl: member.avatarUrl || '',
    });
  };

  const openCreateModal = () => {
    setFormError('');
    setConfirmDeleteId(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setPasswordSuccess('');
    setEditingMember({ isNew: true });
    setEnrollInActiveLeague(Boolean(scopedLeague || activeLeague));
    setDraft({
      ...EMPTY_DRAFT,
      timezone: detectLocalTimezone(),
    });
  };

  const closeModal = () => {
    setEditingMember(null);
    setFormError('');
    setConfirmDeleteId(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError('');
    setPasswordSuccess('');
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const handleSavePassword = async () => {
    if (!onUpdatePassword) return;
    setPasswordError('');
    setPasswordSuccess('');
    if (newPassword.length < 6) {
      setPasswordError(
        lang === 'es'
          ? 'La contraseña debe tener al menos 6 caracteres.'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(
        lang === 'es' ? 'Las contraseñas no coinciden.' : 'Passwords do not match.'
      );
      return;
    }
    setSavingPassword(true);
    try {
      const res = await onUpdatePassword(newPassword);
      if (res?.error) {
        setPasswordError(res.error);
      } else {
        setNewPassword('');
        setConfirmNewPassword('');
        setPasswordSuccess(
          lang === 'es'
            ? '¡Contraseña guardada! Ahora puedes iniciar sesión con tu correo y contraseña.'
            : 'Password saved! You can now sign in with Email & Password anytime.'
        );
      }
    } finally {
      setSavingPassword(false);
    }
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError(
        lang === 'es'
          ? 'Selecciona una imagen válida (PNG, JPG, WEBP).'
          : 'Please select a valid image file (PNG, JPG, WEBP).'
      );
      return;
    }
    setFormError('');
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || '');
      const optimized = await compressAvatarDataUrl(raw);
      setDraft((prev) => ({ ...prev, avatarUrl: optimized }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedTag = draft.gamertag.trim();
    if (!trimmedTag) {
      setFormError(lang === 'es' ? 'El Gamertag es obligatorio.' : 'Gamertag is required.');
      return;
    }

    const normalizedEmail = normalizeEmail(draft.email);
    if (!isValidEmail(normalizedEmail)) {
      setFormError(
        lang === 'es'
          ? 'Ingresa un correo electrónico válido (ej. jugador@ejemplo.com).'
          : 'Please enter a valid email address (e.g. player@example.com).'
      );
      return;
    }

    const normalizedPhone = normalizeE164Phone(draft.phone);
    if (!isValidE164Phone(normalizedPhone)) {
      setFormError(
        lang === 'es'
          ? 'El teléfono debe estar en formato E.164 (ej. +15551234567 o +50371234567).'
          : 'Telephone # must be in E.164 format (e.g. +15551234567 or +50371234567).'
      );
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const firstName = draft.firstName.trim();
      const lastName = draft.lastName.trim();
      const fullName = [firstName, lastName].filter(Boolean).join(' ');

      const payload = {
        ...draft,
        division: normalizeDivision(draft.division),
        gamertag: trimmedTag,
        firstName,
        lastName,
        displayName: fullName || draft.displayName.trim() || trimmedTag,
        email: normalizedEmail,
        discordUsername: draft.discordUsername.trim().replace(/^@+/, ''),
        twitchUsername: draft.twitchUsername.trim().replace(/^@+/, ''),
        quote: draft.quote.trim(),
        phone: normalizedPhone,
        rating: BASE_PLAYER_OVR,
      };
      if (editingMember?.isNew) {
        const targetEnrollLeagueId =
          enrollInActiveLeague ? (scopedLeague?.id || activeLeague?.id || '') : '';
        const res = await onCreateMemberProfile?.({
          ...payload,
          ...(targetEnrollLeagueId ? { enrollLeagueId: targetEnrollLeagueId } : {}),
        });
        if (res && typeof res === 'object') {
          if (res.ok) closeModal();
          else setFormError(res.error || 'Failed to create member.');
        } else if (res !== false) {
          closeModal();
        }
      } else if (editingMember?.id) {
        const res = await onUpdateMemberProfile?.(editingMember.id, payload);
        if (res && typeof res === 'object') {
          if (res.ok) closeModal();
          else setFormError(res.error || 'Failed to update member.');
        } else if (res !== false) {
          closeModal();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (memberId) => {
    setSaving(true);
    setFormError('');
    try {
      const res = await onDeleteMemberProfile?.(memberId);
      if (res && typeof res === 'object') {
        if (res.ok) closeModal();
        else setFormError(res.error || 'Failed to delete member.');
      } else if (res !== false) {
        closeModal();
      }
    } finally {
      setSaving(false);
    }
  };

  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs font-medium ${
    isLight
      ? 'bg-white border-slate-300 text-slate-900'
      : 'bg-slate-950 border-slate-700 text-slate-100'
  }`;

  const canOpenEditModal = Boolean(
    editingMember &&
      (isAdmin || (!editingMember.isNew && currentUser?.id === editingMember.id))
  );

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div
        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${surfaceBg}`}
      >
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-emerald-400" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black">
                {lang === 'es'
                  ? `Jugadores y Perfiles (${visibleMembers.length})`
                  : `Members & Profiles (${visibleMembers.length})`}
              </h2>
              {scopedLeague && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                    isUltimateTeamLeague(scopedLeague)
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                      : isLight
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  }`}
                >
                  {isUltimateTeamLeague(scopedLeague) && <Sparkles className="w-3 h-3" />}
                  {scopedLeague.name}
                </span>
              )}
            </div>
            <p className={`text-[11px] ${mutedText}`}>
              {isAdmin
                ? lang === 'es'
                  ? 'Mostrando la plantilla del torneo seleccionado. Puedes cambiar de torneo o ver el directorio global.'
                  : 'Showing the selected tournament roster. Switch tournaments or view the global directory anytime.'
                : lang === 'es'
                  ? 'Doble clic en cualquier jugador de este torneo para inspeccionar sus estadísticas completas.'
                  : 'Double-click any player in this tournament to inspect full tracked statistics.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {((leagues || []).length > 1 || isAdmin) && (
            <select
              value={rosterScope}
              onChange={(e) => setRosterScope(e.target.value)}
              aria-label={lang === 'es' ? 'Filtrar por torneo' : 'Filter by tournament'}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            >
              {(leagues || []).map((lg) => (
                <option key={lg.id} value={lg.id}>
                  {formatLeagueOptionLabel(lg, lang)} ({(lg.memberIds || []).length})
                </option>
              ))}
              {isAdmin && (
                <option value="all">
                  {lang === 'es'
                    ? `Directorio Global (${(members || []).filter((m) => m.id !== 'm0').length})`
                    : `All Members Directory (${(members || []).filter((m) => m.id !== 'm0').length})`}
                </option>
              )}
            </select>
          )}

          <div className="relative">
            <Search
              className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${mutedText}`}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'es' ? 'Buscar gamertag, nombre, Discord...' : 'Search gamertag, name, Discord...'
              }
              className={`pl-8 pr-3 py-1.5 rounded-xl border text-xs ${
                isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
              }`}
            />
          </div>

          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label={lang === 'es' ? 'Filtrar por división' : 'Filter by division'}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
              isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
            }`}
          >
            <option value="all">{lang === 'es' ? 'Todas las Divisiones' : 'All Divisions'}</option>
            <option value="1">
              {lang === 'es'
                ? `1ª División (${div1Count})`
                : `1st Division (${div1Count})`}
            </option>
            <option value="2">
              {lang === 'es'
                ? `2ª División (${div2Count})`
                : `2nd Division (${div2Count})`}
            </option>
            <option value="none">
              {lang === 'es' ? 'Sin División' : 'Unassigned'}
            </option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
              isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
            }`}
          >
            <option value="all">{lang === 'es' ? 'Todos los Roles' : 'All Roles'}</option>
            <option value="admin">{lang === 'es' ? 'Administradores' : 'Admins'}</option>
            <option value="player">{lang === 'es' ? 'Jugadores' : 'Players'}</option>
          </select>

          <select
            value={claimFilter}
            onChange={(e) => setClaimFilter(e.target.value)}
            aria-label={lang === 'es' ? 'Filtrar por estado de cuenta' : 'Filter by account claim status'}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
              isLight ? 'bg-slate-50 border-slate-300' : 'bg-slate-950 border-slate-700'
            }`}
          >
            <option value="all">
              {lang === 'es' ? 'Todas las Cuentas' : 'All Accounts'}
            </option>
            <option value="claimed">
              {lang === 'es' ? `Vinculadas (${claimedCount})` : `Claimed (${claimedCount})`}
            </option>
            <option value="unclaimed">
              {lang === 'es' ? `Sin Vincular (${unclaimedCount})` : `Unclaimed (${unclaimedCount})`}
            </option>
          </select>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/20"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {lang === 'es' ? 'Agregar Miembro' : 'Add Member'}
            </button>
          )}
        </div>
      </div>

      {/* Member Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleMembers.map((m) => {
          const r = standings.find((s) => s.id === m.id);
          const honors = honorsByMemberId[m.id] || null;
          const hasHonors = Boolean(
            honors &&
              (honors.goldCount > 0 ||
                honors.silverCount > 0 ||
                honors.bronzeCount > 0 ||
                (honors.customAwards?.length || 0) > 0)
          );
          const isMemberAdmin =
            m.role === 'admin' ||
            m.id === 'm1' ||
            m.gamertag?.toLowerCase() === 'mrmerino';
          const isMe = currentUser?.id === m.id;
          const canEditCard = isAdmin || isMe;
          const fullName =
            [m.firstName, m.lastName].filter(Boolean).join(' ') || m.displayName;

          return (
            <div
              key={m.id}
              onDoubleClick={() => onInspectMember(m.id)}
              title={
                lang === 'es'
                  ? 'Doble clic para ver estadísticas'
                  : 'Double-click to inspect player stats'
              }
              className={`p-5 rounded-2xl border transition-all cursor-pointer hover:border-emerald-500/50 flex flex-col justify-between gap-4 ${surfaceBg}`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-xl shrink-0 overflow-hidden shadow-md ring-1 ring-white/10"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.avatarUrl ? (
                        <img
                          src={m.avatarUrl}
                          alt={m.gamertag}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (m.gamertag || '?')[0]
                      )}
                    </div>
                    <div className="min-w-0">
                      {/* Gamertag + Country Flag */}
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-black text-lg tracking-tight leading-tight truncate">
                          {m.gamertag}
                        </span>
                        <Flag country={m.country} />
                      </div>
                      <p className={`text-sm font-medium truncate mt-0.5 ${mutedText}`}>
                        {fullName}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        {m.division && (
                          <DivisionBadge
                            division={m.division}
                            lang={lang}
                            isLight={isLight}
                            size="sm"
                          />
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            isLight
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-slate-800 text-slate-200'
                          }`}
                        >
                          <Gamepad2 className="w-3 h-3 text-emerald-400" />
                          {displayPlatform(m.platform)}
                        </span>
                        {isMemberAdmin && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[11px] font-black uppercase">
                            <Shield className="w-3 h-3" />
                            Admin
                          </span>
                        )}
                        {isMe && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-400 text-[11px] font-black uppercase">
                            {lang === 'es' ? 'Tu Cuenta' : 'You'}
                          </span>
                        )}
                        {(isAdmin || isRegisteredUser || claimFilter !== 'all') && (
                          m.authUserId ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[11px] font-bold">
                              <CheckCircle2 className="w-3 h-3" />
                              {lang === 'es' ? 'Vinculado' : 'Claimed'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[11px] font-bold">
                              {lang === 'es' ? 'Sin Vincular' : 'Unclaimed'}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  {canEditCard && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(m);
                      }}
                      title={lang === 'es' ? 'Editar perfil' : 'Edit member profile'}
                      className={`p-2 rounded-xl border text-xs font-bold shrink-0 transition-colors ${
                        isLight
                          ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                          : 'border-slate-700 hover:bg-slate-800 text-slate-200'
                      }`}
                    >
                      <Edit3 className="w-4 h-4 text-emerald-400" />
                    </button>
                  )}
                </div>

                {/* Secondary Metadata (Email / Socials / Timezone / Honors) */}
                {(((isAdmin || isMe) && m.email) ||
                  m.discordUsername ||
                  m.twitchUsername ||
                  m.timezone ||
                  hasHonors) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(isAdmin || isMe) && m.email && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold truncate max-w-[220px] ${
                          isLight
                            ? 'bg-slate-100 text-slate-700'
                            : 'bg-slate-800/80 text-slate-300'
                        }`}
                      >
                        <Mail className="w-3 h-3 shrink-0 text-emerald-400" />
                        <span className="truncate">{m.email}</span>
                      </span>
                    )}
                    {m.discordUsername && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 text-[11px] font-bold">
                        Discord: {m.discordUsername}
                      </span>
                    )}
                    {m.twitchUsername && (
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 text-[11px] font-bold">
                        Twitch: {m.twitchUsername}
                      </span>
                    )}
                    {m.timezone && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[11px] font-bold">
                        <Clock className="w-3 h-3" />
                        {m.timezone.split('/').pop()?.replace(/_/g, ' ')}
                      </span>
                    )}
                    {hasHonors && (
                      <div className="inline-flex flex-wrap items-center gap-2 text-xs font-extrabold tabular-nums ml-0.5">
                        {honors.goldCount > 0 && (
                          <span className="text-amber-400">🏆 ×{honors.goldCount}</span>
                        )}
                        {honors.silverCount > 0 && (
                          <span className={mutedText}>🥈 ×{honors.silverCount}</span>
                        )}
                        {honors.bronzeCount > 0 && (
                          <span className="text-amber-600">🥉 ×{honors.bronzeCount}</span>
                        )}
                        {(honors.customAwards?.length || 0) > 0 && (
                          <span className="text-emerald-400">
                            ★ {honors.customAwards.length}{' '}
                            {lang === 'es'
                              ? honors.customAwards.length === 1
                                ? 'placa'
                                : 'placas'
                              : honors.customAwards.length === 1
                                ? 'plaque'
                                : 'plaques'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {m.quote && (
                  <p
                    className={`text-xs italic flex items-start gap-1.5 line-clamp-2 leading-relaxed ${mutedText}`}
                  >
                    <MessageSquareQuote className="w-4 h-4 text-emerald-400/70 shrink-0 mt-0.5" />
                    <span>&ldquo;{m.quote}&rdquo;</span>
                  </p>
                )}
              </div>

              <div className="space-y-3">
                {/* Prominent Scoreboard Stats Strip */}
                <div
                  className={`rounded-xl border py-3 px-2 grid grid-cols-5 gap-1 text-center ${
                    isLight
                      ? 'bg-slate-50 border-slate-200/90'
                      : 'bg-slate-950/60 border-slate-800/90'
                  }`}
                >
                  <div>
                    <p className="text-lg sm:text-xl font-black tabular-nums leading-none">
                      {r?.p || 0}
                    </p>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider mt-1.5 ${mutedText}`}
                      title={lang === 'es' ? 'Partidos Jugados' : 'Games Played'}
                    >
                      {lang === 'es' ? 'PJ' : 'GP'}
                    </p>
                  </div>
                  <div>
                    <p className="text-base sm:text-lg font-black text-emerald-400 tabular-nums leading-none whitespace-nowrap pt-0.5">
                      {r?.w || 0}-{r?.d || 0}-{r?.l || 0}
                    </p>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider mt-1.5 ${mutedText}`}
                      title={
                        lang === 'es'
                          ? 'Ganes - Empates - Perdidos'
                          : 'Wins - Draws - Losses'
                      }
                    >
                      {lang === 'es' ? 'G-E-P' : 'W-D-L'}
                    </p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-black text-emerald-300 tabular-nums leading-none">
                      {r?.pts || 0}
                    </p>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider mt-1.5 ${mutedText}`}
                    >
                      PTS
                    </p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-black tabular-nums leading-none">
                      {r?.gf || 0}
                    </p>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider mt-1.5 ${mutedText}`}
                    >
                      GF
                    </p>
                  </div>
                  <div>
                    <p className="text-lg sm:text-xl font-black text-amber-400 tabular-nums leading-none">
                      {Number(r?.ovr ?? BASE_PLAYER_OVR).toFixed(1)}
                    </p>
                    <p
                      className={`text-[11px] font-bold uppercase tracking-wider mt-1.5 ${mutedText}`}
                    >
                      OVR
                    </p>
                  </div>
                </div>

                {/* Recent Form & Actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(r?.recentForm || []).length > 0 ? (
                      r.recentForm.map((res, idx) => (
                        <span
                          key={idx}
                          title={formatFormLabel(res, lang)}
                          className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center ${
                            res === 'W'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : res === 'D'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-rose-500/20 text-rose-400'
                          }`}
                        >
                          {formatFormLetter(res, lang)}
                        </span>
                      ))
                    ) : (
                      <span className={`text-xs font-medium ${mutedText}`}>
                        {lang === 'es' ? 'Sin partidos aún' : 'No form yet'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isRegisteredUser && !isMe && m.phone && (() => {
                      const waUrl = buildWhatsAppUrl(
                        m.phone,
                        buildLeagueWhatsAppMessage({
                          targetGamertag: m.gamertag,
                          leagueName,
                          lang,
                        })
                      );
                      if (!waUrl) return null;
                      return (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={
                            lang === 'es'
                              ? `Enviar WhatsApp a ${m.gamertag} (${m.phone})`
                              : `Message ${m.gamertag} on WhatsApp (${m.phone})`
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                            isLight
                              ? 'bg-[#128C7E]/12 hover:bg-[#128C7E]/20 border-[#128C7E]/35 text-[#0d6e62]'
                              : 'bg-[#25D366]/15 hover:bg-[#25D366]/25 border-[#25D366]/35 text-[#25D366]'
                          }`}
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>WhatsApp</span>
                        </a>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => onInspectMember(m.id)}
                      className="text-xs font-extrabold text-emerald-400 hover:text-emerald-300 transition-colors"
                    >
                      {lang === 'es' ? 'Ver Estadísticas →' : 'View Stats →'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Member Profile Modal */}
      {canOpenEditModal && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4 ${surfaceBg}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black flex items-center gap-2">
                {editingMember.isNew ? (
                  <>
                    <Plus className="w-4 h-4 text-emerald-400" />
                    {lang === 'es' ? 'Agregar Nuevo Miembro' : 'Add New Member'}
                  </>
                ) : (
                  <>
                    <Edit3 className="w-4 h-4 text-emerald-400" />
                    {lang === 'es'
                      ? `Editar Perfil: ${editingMember.gamertag}`
                      : `Edit Profile: ${editingMember.gamertag}`}
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg hover:bg-slate-800/40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {/* Avatar Row */}
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-black overflow-hidden shrink-0 border border-white/15"
                  style={{ backgroundColor: draft.color }}
                >
                  {draft.avatarUrl ? (
                    <img
                      src={draft.avatarUrl}
                      alt={draft.gamertag || 'Avatar'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (draft.gamertag || 'P')[0].toUpperCase()
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                      isLight
                        ? 'border-slate-300 hover:bg-slate-100'
                        : 'border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5 text-emerald-400" />
                    {lang === 'es' ? 'Subir Foto' : 'Upload Photo'}
                  </button>
                  {draft.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, avatarUrl: '' }))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-400 text-xs font-bold hover:bg-rose-500/25"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {lang === 'es' ? 'Quitar' : 'Remove'}
                    </button>
                  )}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Row 1: Platform & Gamertag next to each other */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Plataforma de Juego' : 'Gaming Platform'}
                  </label>
                  <select
                    value={draft.platform}
                    onChange={(e) => setDraft((prev) => ({ ...prev, platform: e.target.value }))}
                    className={inputClass}
                  >
                    {PLATFORM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Gamertag / ID en Plataforma *' : 'Platform Gamertag *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={draft.gamertag}
                    onChange={(e) => setDraft((prev) => ({ ...prev, gamertag: e.target.value }))}
                    className={inputClass}
                    placeholder={lang === 'es' ? 'Ingresa el gamertag' : 'Enter gamertag'}
                  />
                </div>
              </div>

              {/* Row 1b: Player Division Selector (1st / 2nd Division) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className={`block text-[11px] font-bold ${mutedText}`}>
                    {lang === 'es' ? 'División del Jugador' : 'Player Division'}
                  </label>
                  {draft.division && (
                    <DivisionBadge
                      division={draft.division}
                      lang={lang}
                      isLight={isLight}
                      size="xs"
                    />
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DIVISION_OPTIONS.map((opt) => {
                    const active = normalizeDivision(draft.division) === opt.value;
                    let activeStyle = isLight
                      ? 'border-slate-500 bg-slate-200/80 text-slate-900'
                      : 'border-slate-400 bg-slate-800 text-white';
                    if (opt.value === '1') {
                      activeStyle = isLight
                        ? 'border-amber-500 bg-amber-100 text-amber-900'
                        : 'border-amber-400 bg-amber-500/20 text-amber-200';
                    } else if (opt.value === '2') {
                      activeStyle = isLight
                        ? 'border-sky-500 bg-sky-100 text-sky-900'
                        : 'border-sky-400 bg-sky-500/20 text-sky-200';
                    }
                    const idleStyle = isLight
                      ? 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                      : 'border-slate-700 bg-slate-950 hover:bg-slate-900 text-slate-300';

                    return (
                      <button
                        key={opt.value || 'none'}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, division: opt.value }))}
                        className={`px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
                          active ? activeStyle : idleStyle
                        }`}
                      >
                        {lang === 'es' ? opt.labelEs : opt.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: First Name & Last Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Nombre' : 'First Name'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.firstName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, firstName: e.target.value }))}
                    className={inputClass}
                    placeholder={lang === 'es' ? 'Nombre' : 'First name'}
                  />
                </div>
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Apellido' : 'Last Name'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.lastName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, lastName: e.target.value }))}
                    className={inputClass}
                    placeholder={lang === 'es' ? 'Apellido' : 'Last name'}
                  />
                </div>
              </div>

              {/* Row 2b: Email Address & Account Claim Status */}
              <div
                className={`p-3 rounded-xl border space-y-2.5 ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className={`text-[11px] font-bold flex items-center gap-1.5 ${mutedText}`}>
                    <Mail className="w-3.5 h-3.5 text-emerald-400" />
                    {lang === 'es'
                      ? 'Correo Electrónico (Inicio de Sesión / Reclamo)'
                      : 'Email Address (Account Login & Auto-Claim)'}
                  </label>
                  {!editingMember.isNew && (
                    editingMember.authUserId ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase">
                        <CheckCircle2 className="w-3 h-3" />
                        {lang === 'es' ? 'Cuenta Vinculada' : 'Account Claimed'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[10px] font-black uppercase">
                        {lang === 'es' ? 'Sin Vincular' : 'Unclaimed'}
                      </span>
                    )
                  )}
                </div>

                <input
                  type="email"
                  maxLength={120}
                  value={draft.email}
                  onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                  className={inputClass}
                  placeholder={lang === 'es' ? 'correo@ejemplo.com' : 'email@example.com'}
                />

                <p className={`text-[10px] leading-snug ${mutedText}`}>
                  {lang === 'es'
                    ? 'Si agregas el correo del jugador, su cuenta se vinculará automáticamente cuando inicie sesión con su correo o enlace mágico.'
                    : 'Adding the player’s email reserves this profile for them and auto-links their account as soon as they sign in with Email or a Magic Link.'}
                </p>

                {isAdmin && !editingMember.isNew && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!editingMember.authUserId ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const url = buildClaimLink(editingMember.id);
                            if (onCopyClaimLink) {
                              onCopyClaimLink(editingMember, url);
                            } else {
                              navigator.clipboard?.writeText(url);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-[11px] font-bold transition-colors"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Copiar Enlace de Reclamo' : 'Copy Claim Link'}
                        </button>
                        {(() => {
                          const claimUrl = buildClaimLink(editingMember.id);
                          const mailtoUrl = buildClaimMailtoUrl({
                            email: normalizeEmail(draft.email),
                            gamertag: editingMember.gamertag,
                            leagueName,
                            claimUrl,
                          });
                          return (
                            <a
                              href={mailtoUrl}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-400 hover:text-white text-[11px] font-bold transition-colors"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              {lang === 'es' ? 'Enviar Correo (ES + EN)' : 'Send Claim Email (ES + EN)'}
                            </a>
                          );
                        })()}
                        {draft.phone && isValidE164Phone(normalizeE164Phone(draft.phone)) && (() => {
                          const claimUrl = buildClaimLink(editingMember.id);
                          const msg = buildBilingualClaimMessage({
                            gamertag: editingMember.gamertag,
                            leagueName,
                            claimUrl,
                          });
                          const waUrl = buildWhatsAppUrl(normalizeE164Phone(draft.phone), msg);
                          if (!waUrl) return null;
                          return (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#25D366]/40 bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] text-[11px] font-bold transition-colors"
                            >
                              <WhatsAppIcon className="w-3.5 h-3.5" />
                              {lang === 'es' ? 'Enviar por WhatsApp (ES + EN)' : 'Send via WhatsApp (ES + EN)'}
                            </a>
                          );
                        })()}
                      </>
                    ) : (
                      onUnlinkMemberAccount &&
                      editingMember.id !== currentUser?.id &&
                      editingMember.gamertag?.toLowerCase() !== 'mrmerino' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              const res = await onUnlinkMemberAccount(editingMember.id);
                              if (res?.ok) {
                                setEditingMember((prev) =>
                                  prev ? { ...prev, authUserId: null } : prev
                                );
                              } else if (res?.error) {
                                setFormError(res.error);
                              }
                            } finally {
                              setSaving(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-[11px] font-bold transition-colors"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                          {lang === 'es' ? 'Desvincular Cuenta' : 'Unlink Account'}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Row 2c: Set / Change Password (Self-only when logged in via Supabase) */}
              {!editingMember.isNew &&
                editingMember.id === currentUser?.id &&
                onUpdatePassword && (
                  <div
                    className={`p-3 rounded-xl border space-y-2.5 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <label
                      className={`text-[11px] font-bold flex items-center gap-1.5 ${mutedText}`}
                    >
                      <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                      {lang === 'es'
                        ? 'Contraseña de Cuenta (Crear o Cambiar)'
                        : 'Account Password (Set or Change)'}
                    </label>
                    <p className={`text-[10px] leading-snug ${mutedText}`}>
                      {lang === 'es'
                        ? '¿Reclamaste tu cuenta con un Enlace Mágico? Crea una contraseña aquí para iniciar sesión también con Correo y Contraseña.'
                        : 'Claimed your account with a Magic Link? Set a password here so you can also sign in with Email & Password anytime.'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className={inputClass}
                        placeholder={
                          lang === 'es' ? 'Nueva contraseña (mín. 6)' : 'New password (min 6)'
                        }
                      />
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className={inputClass}
                        placeholder={
                          lang === 'es' ? 'Confirmar contraseña' : 'Confirm password'
                        }
                      />
                    </div>
                    {passwordError && (
                      <p className="text-[11px] font-bold text-rose-400">{passwordError}</p>
                    )}
                    {passwordSuccess && (
                      <p className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{passwordSuccess}</span>
                      </p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingPassword || !newPassword || !confirmNewPassword}
                        onClick={handleSavePassword}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold transition-colors"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {savingPassword
                          ? lang === 'es'
                            ? 'Guardando...'
                            : 'Saving...'
                          : lang === 'es'
                            ? 'Guardar Contraseña'
                            : 'Save Password'}
                      </button>
                    </div>
                  </div>
                )}

              {/* Row 3: Discord & Twitch Usernames */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Usuario de Discord' : 'Discord Username'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.discordUsername}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, discordUsername: e.target.value }))
                    }
                    className={inputClass}
                    placeholder={lang === 'es' ? 'Usuario de Discord' : 'Discord username'}
                  />
                </div>
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'Usuario de Twitch' : 'Twitch Username'}
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.twitchUsername}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, twitchUsername: e.target.value }))
                    }
                    className={inputClass}
                    placeholder={lang === 'es' ? 'Usuario de Twitch' : 'Twitch username'}
                  />
                </div>
              </div>

              {/* Row 4: Telephone # in E.164 Format */}
              <div>
                <label className={`block text-[11px] font-bold mb-1 flex items-center gap-1 ${mutedText}`}>
                  <Phone className="w-3 h-3 text-emerald-400" />
                  {lang === 'es' ? 'Teléfono (Formato E.164)' : 'Telephone # (E.164 Format)'}
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  value={draft.phone}
                  onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))}
                  className={inputClass}
                  placeholder="+15551234567, +50371234567, or +50491234567"
                />
                <p className={`mt-1 text-[10px] ${mutedText}`}>
                  {lang === 'es'
                    ? 'Incluye código de país con signo + (ej. +50371234567, +50491234567, +15551234567).'
                    : 'Include "+" and country code with digits only (e.g. +15551234567, +50371234567, +50491234567).'}
                </p>
              </div>

              {/* Row 5: Quote */}
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                  {lang === 'es' ? 'Frase / Quote del Jugador' : 'Player Quote'}
                </label>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={draft.quote}
                  onChange={(e) => setDraft((prev) => ({ ...prev, quote: e.target.value }))}
                  className={inputClass}
                  placeholder={
                    lang === 'es'
                      ? 'Ej. "El balón siempre al piso."'
                      : 'e.g. "Defense wins championships."'
                  }
                />
              </div>

              {/* Row 6: Country & Timezone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                    {lang === 'es' ? 'País / Ubicación' : 'Country / Location'}
                  </label>
                  <select
                    value={draft.country}
                    onChange={(e) => setDraft((prev) => ({ ...prev, country: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="SV">El Salvador (SV)</option>
                    <option value="HN">Honduras (HN)</option>
                    <option value="US">United States (US)</option>
                  </select>
                </div>

                <div>
                  <label className={`block text-[11px] font-bold mb-1 flex items-center gap-1 ${mutedText}`}>
                    <Clock className="w-3 h-3 text-emerald-400" />
                    {lang === 'es' ? 'Zona Horaria' : 'Timezone'}
                  </label>
                  <select
                    value={draft.timezone}
                    onChange={(e) => setDraft((prev) => ({ ...prev, timezone: e.target.value }))}
                    className={inputClass}
                  >
                    {!TIMEZONE_OPTIONS.some((opt) => opt.value === draft.timezone) &&
                      draft.timezone && (
                        <option value={draft.timezone}>
                          {getShortTimezoneLabel(draft.timezone)}
                        </option>
                      )}
                    {TIMEZONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 7: Admin Role & Base Rating */}
              {isAdmin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                      {lang === 'es' ? 'Rol' : 'Role'}
                    </label>
                    <select
                      value={draft.role}
                      disabled={
                        editingMember.id === 'm1' ||
                        editingMember.gamertag?.toLowerCase() === 'mrmerino'
                      }
                      onChange={(e) => setDraft((prev) => ({ ...prev, role: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="player">{lang === 'es' ? 'Jugador' : 'Player'}</option>
                      <option value="admin">{lang === 'es' ? 'Administrador' : 'Admin'}</option>
                    </select>
                  </div>

                  <div>
                    <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                      {lang === 'es' ? 'OVR Actual (Automático)' : 'Live OVR (Auto)'}
                    </label>
                    <div
                      className={`${inputClass} flex items-center justify-between opacity-85 cursor-default`}
                    >
                      <span className="font-black text-amber-400 tabular-nums">
                        {Number(
                          standings.find((s) => s.id === editingMember?.id)?.ovr ??
                            BASE_PLAYER_OVR
                        ).toFixed(1)}
                      </span>
                      <span className={`text-[10px] ${mutedText}`}>
                        {lang === 'es' ? 'Base 6.0 + partidos' : 'Base 6.0 + matches'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Badge Color */}
              <div>
                <label className={`block text-[11px] font-bold mb-1 ${mutedText}`}>
                  {lang === 'es' ? 'Color de Perfil' : 'Badge Color'}
                </label>
                <div className="flex items-center gap-1.5 flex-wrap py-1">
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, color: hex }))}
                      className={`w-6 h-6 rounded-lg border-2 transition-transform ${
                        draft.color === hex
                          ? 'border-white scale-110 shadow'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                </div>
              </div>

              {/* Enroll newly created player directly into active tournament */}
              {isAdmin && editingMember?.isNew && (scopedLeague || activeLeague) && (
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer ${
                    isLight
                      ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-slate-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={enrollInActiveLeague}
                    onChange={(e) => setEnrollInActiveLeague(e.target.checked)}
                    className="mt-0.5 rounded accent-emerald-500"
                  />
                  <span>
                    <span className="font-bold block">
                      {lang === 'es'
                        ? `Inscribir automáticamente en ${(scopedLeague || activeLeague).name}`
                        : `Automatically enroll in ${(scopedLeague || activeLeague).name}`}
                    </span>
                    <span className={`text-[11px] ${mutedText}`}>
                      {lang === 'es'
                        ? 'El jugador aparecerá de inmediato solo en la plantilla de este torneo.'
                        : 'The player will be added directly to this tournament’s separate roster.'}
                    </span>
                  </span>
                </label>
              )}

              {formError && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs font-bold">
                  {formError}
                </div>
              )}

              <div className="pt-2 border-t border-slate-800/40 flex flex-wrap items-center justify-between gap-2">
                {isAdmin &&
                !editingMember.isNew &&
                editingMember.id !== 'm1' &&
                editingMember.gamertag?.toLowerCase() !== 'mrmerino' &&
                editingMember.id !== currentUser?.id ? (
                  confirmDeleteId === editingMember.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleDelete(editingMember.id)}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
                      >
                        {lang === 'es' ? 'Confirmar Eliminar' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
                          isLight ? 'border-slate-300' : 'border-slate-700'
                        }`}
                      >
                        {lang === 'es' ? 'Cancelar' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(editingMember.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {lang === 'es' ? 'Eliminar' : 'Delete'}
                    </button>
                  )
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold ${
                      isLight
                        ? 'border-slate-300 hover:bg-slate-100'
                        : 'border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {lang === 'es' ? 'Cancelar' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {saving
                      ? lang === 'es'
                        ? 'Guardando...'
                        : 'Saving...'
                      : lang === 'es'
                        ? 'Guardar Perfil'
                        : 'Save Profile'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default MembersDirectory;
