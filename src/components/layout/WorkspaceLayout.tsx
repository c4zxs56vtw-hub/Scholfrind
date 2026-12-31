import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  Building2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  CreditCard,
  Database,
  FileCheck2,
  FileSearch,
  FolderKanban,
  History,
  Home,
  LogOut,
  MailOpen,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getSelectableOrganizations,
  getSelectableWorkspaces,
} from '../../api/sessionManager';
import {
  getWorkspaceDisplayLabel,
  resolveDefaultWorkspacePathForRole,
} from '../../features/auth/authAndPartnerLogic';
import { UserRole } from '../../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ElementType;
  badgeCount?: number;
  activePrefixes?: string[];
}

export const WorkspaceLayout: React.FC<{ workspaceRole: UserRole }> = ({
  workspaceRole,
}) => {
  const {
    apiConfig,
    currentUser,
    currentStudent,
    currentOrganization,
    users,
    scholarships,
    invitations,
    applications,
    notifications,
    duplicates,
    partnerRequests,
    switchDemoUser,
    switchDemoRole,
    switchAuthorizedWorkspace,
    logoutUser,
    resetDemoData,
    toastMessage,
  } = useApp();

  const isRealMode = apiConfig.mode === 'real';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [avatarDropdownOpen, setAvatarDropdownOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const selectableWorkspaces = getSelectableWorkspaces(currentUser);
  const activeOrgMemberships = getSelectableOrganizations(currentUser);
  const hasMultipleWorkspacesOrOrgs =
    selectableWorkspaces.length > 1 || activeOrgMemberships.length > 1;

  // Synchronise l'espace actif uniquement en mode mock (en mode réel, ProtectedRoute protège strictement les routes)
  useEffect(() => {
    if (isRealMode) return;
    const activeWorkspace = currentUser.activeWorkspace || currentUser.role;
    if (activeWorkspace !== workspaceRole) {
      if (currentUser.grantedRoles?.includes(workspaceRole)) {
        void switchAuthorizedWorkspace(workspaceRole);
      } else {
        switchDemoRole(workspaceRole);
      }
    }
  }, [workspaceRole, isRealMode]);

  useEffect(() => {
    setAvatarDropdownOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) {
        setAvatarDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setAvatarDropdownOpen(false);
    setMobileMenuOpen(false);
    await logoutUser();
    navigate(isRealMode ? '/connexion' : '/');
  };

  const handleAuthorizedWorkspaceSwitch = async (
    targetRole: UserRole,
    organizationId?: string
  ) => {
    setAvatarDropdownOpen(false);
    setMobileMenuOpen(false);
    const ok = await switchAuthorizedWorkspace(targetRole, organizationId);
    if (ok) {
      navigate(resolveDefaultWorkspacePathForRole(targetRole));
    }
  };

  const studentPendingInvitations = invitations.filter(
    (i) => i.studentId === currentStudent.id && i.status === 'PENDING'
  ).length;

  const studentUnreadNotifs = notifications.filter(
    (n) => n.userId === currentUser.id && !n.read
  ).length;

  const studentActivitiesBadge =
    studentPendingInvitations + studentUnreadNotifs;

  const pendingCurationCount = scholarships.filter(
    (s) => s.curationStatus === 'PENDING_REVIEW'
  ).length;

  const pendingDuplicatesCount = duplicates.filter(
    (d) => d.status === 'PENDING'
  ).length;

  const orgApplicationsCount = applications.filter(
    (a) => a.organizationId === currentOrganization.id
  ).length;

  const pendingPartnerRequestsCount = (partnerRequests || []).filter(
    (r) =>
      r.status === 'SUBMITTED' ||
      r.status === 'UNDER_REVIEW' ||
      r.status === 'MORE_INFO_REQUIRED'
  ).length;

  // Navigation structurée : 5 destinations principales pour l'espace étudiant
  const navItemsByRole: Record<
    UserRole,
    { sectionTitle: string; items: NavItem[] }[]
  > = {
    USER: [
      {
        sectionTitle: 'Compte',
        items: [
          {
            label: 'Mon compte',
            to: '/account',
            icon: User,
            activePrefixes: ['/account', '/compte'],
          },
          {
            label: 'Explorer les bourses',
            to: '/bourses',
            icon: Compass,
            activePrefixes: ['/bourses', '/catalogue'],
          },
          {
            label: 'Guide',
            to: '/fonctionnement',
            icon: FileSearch,
          },
        ],
      },
    ],
    STUDENT: [
      {
        sectionTitle: 'Navigation',
        items: [
          {
            label: 'Accueil',
            to: '/etudiant/tableau-de-bord',
            icon: Home,
            activePrefixes: ['/etudiant/tableau-de-bord'],
          },
          {
            label: 'Explorer',
            to: '/etudiant/recherche',
            icon: Compass,
            activePrefixes: [
              '/etudiant/recherche',
              '/etudiant/bourses',
              '/bourses',
            ],
          },
          {
            label: 'Pour moi',
            to: '/etudiant/recommandations',
            icon: Sparkles,
            activePrefixes: [
              '/etudiant/recommandations',
              '/etudiant/eligibilite',
            ],
          },
          {
            label: 'Activités',
            to: '/etudiant/favoris',
            icon: Bookmark,
            badgeCount: studentActivitiesBadge,
            activePrefixes: [
              '/etudiant/favoris',
              '/etudiant/invitations',
              '/etudiant/notifications',
            ],
          },
          {
            label: 'Profil',
            to: '/etudiant/profil',
            icon: User,
            activePrefixes: [
              '/etudiant/profil',
              '/etudiant/confidentialite',
              '/etudiant/devenir-partenaire',
            ],
          },
        ],
      },
    ],
    ORGANIZATION: [
      {
        sectionTitle: 'Accueil',
        items: [
          {
            label: 'Tableau de bord',
            to: '/organisme/tableau-de-bord',
            icon: Home,
          },
        ],
      },
      {
        sectionTitle: 'Programmes',
        items: [
          {
            label: 'Mes programmes',
            to: '/organisme/programmes',
            icon: FolderKanban,
          },
          {
            label: 'Créer une campagne',
            to: '/organisme/creer-campagne',
            icon: FileCheck2,
          },
        ],
      },
      {
        sectionTitle: 'Candidats',
        items: [
          {
            label: 'Rechercher des profils',
            to: '/organisme/recherche-candidats',
            icon: Search,
          },
          {
            label: 'Invitations envoyées',
            to: '/organisme/invitations',
            icon: MailOpen,
          },
          {
            label: 'Candidatures reçues',
            to: '/organisme/candidatures',
            icon: Users,
            badgeCount: orgApplicationsCount,
          },
        ],
      },
      {
        sectionTitle: 'Sélection',
        items: [
          {
            label: 'Évaluations',
            to: '/organisme/evaluations',
            icon: UserCheck,
          },
          {
            label: 'Décisions',
            to: '/organisme/decisions',
            icon: CheckSquare,
          },
        ],
      },
      {
        sectionTitle: 'Organisation',
        items: [
          {
            label: 'Profil organisme',
            to: '/organisme/profil',
            icon: Building2,
          },
          {
            label: 'Statistiques',
            to: '/organisme/statistiques',
            icon: Database,
          },
          {
            label: 'Abonnement',
            to: '/organisme/abonnement',
            icon: CreditCard,
          },
        ],
      },
    ],
    CURATOR: [
      {
        sectionTitle: 'Accueil',
        items: [
          {
            label: 'Tableau de bord',
            to: '/curateur/tableau-de-bord',
            icon: Home,
          },
        ],
      },
      {
        sectionTitle: 'Vérification',
        items: [
          {
            label: 'Annonces à vérifier',
            to: '/curateur/annonces',
            icon: FileSearch,
            badgeCount: pendingCurationCount,
          },
          {
            label: 'Doublons détectés',
            to: '/curateur/doublons',
            icon: ShieldAlert,
            badgeCount: pendingDuplicatesCount,
          },
        ],
      },
      {
        sectionTitle: 'Sources & Suivi',
        items: [
          {
            label: 'Sources officielles',
            to: '/curateur/sources',
            icon: Database,
          },
          {
            label: 'Historique',
            to: '/curateur/historique',
            icon: History,
          },
        ],
      },
    ],
    ADMIN: [
      {
        sectionTitle: 'Accueil',
        items: [
          {
            label: 'Tableau de bord',
            to: '/admin/tableau-de-bord',
            icon: Home,
          },
        ],
      },
      {
        sectionTitle: 'Communauté',
        items: [
          {
            label: 'Utilisateurs',
            to: '/admin/utilisateurs',
            icon: Users,
          },
          {
            label: 'Organismes',
            to: '/admin/organismes',
            icon: Building2,
            badgeCount: pendingPartnerRequestsCount,
            activePrefixes: ['/admin/organismes', '/admin/demandes-organismes'],
          },
        ],
      },
      {
        sectionTitle: 'Catalogue',
        items: [
          {
            label: 'Programmes',
            to: '/admin/programmes',
            icon: FolderKanban,
          },
          {
            label: 'Sources de données',
            to: '/admin/sources',
            icon: Database,
          },
        ],
      },
      {
        sectionTitle: 'Gestion',
        items: [
          {
            label: 'Abonnements',
            to: '/admin/abonnements',
            icon: CreditCard,
          },
          {
            label: 'Journaux d’audit',
            to: '/admin/audit',
            icon: History,
          },
          {
            label: 'Paramètres',
            to: '/admin/parametres',
            icon: Settings,
          },
        ],
      },
    ],
  };

  const computeInitials = (fullName: string, fallback: string) => {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return fallback;
  };

  const roleLabels: Record<
    UserRole,
    { title: string; subtitle: string; initials: string }
  > = {
    USER: {
      title: 'Mon compte',
      subtitle: currentUser.fullName || 'Compte utilisateur',
      initials: computeInitials(currentUser.fullName || 'SF', 'US'),
    },
    STUDENT: {
      title: 'Espace Étudiant',
      subtitle: isRealMode
        ? currentUser.fullName
        : `${currentStudent.firstName} ${currentStudent.lastName}`,
      initials: isRealMode
        ? computeInitials(currentUser.fullName, 'ET')
        : `${currentStudent.firstName.charAt(0)}${currentStudent.lastName.charAt(0)}`,
    },
    ORGANIZATION: {
      title: 'Espace Organisme',
      subtitle: isRealMode ? currentUser.fullName : currentOrganization.officialName,
      initials: isRealMode ? computeInitials(currentUser.fullName, 'OR') : 'OR',
    },
    CURATOR: {
      title: 'Espace Curateur',
      subtitle: isRealMode ? currentUser.fullName : 'Contrôle qualité des bourses',
      initials: isRealMode ? computeInitials(currentUser.fullName, 'CU') : 'CU',
    },
    ADMIN: {
      title: 'Espace Administrateur',
      subtitle: isRealMode ? currentUser.fullName : 'Supervision plateforme',
      initials: isRealMode ? computeInitials(currentUser.fullName, 'AD') : 'AD',
    },
  };

  const mobileBottomNavByRole: Record<
    UserRole,
    {
      label: string;
      to: string;
      icon: React.ElementType;
      activePrefixes?: string[];
    }[]
  > = {
    USER: [
      {
        label: 'Compte',
        to: '/account',
        icon: User,
        activePrefixes: ['/account', '/compte'],
      },
      { label: 'Catalogue', to: '/bourses', icon: Compass },
      { label: 'Guide', to: '/fonctionnement', icon: FileSearch },
      { label: 'Organismes', to: '/organismes', icon: Building2 },
      { label: 'Accueil', to: '/', icon: Home },
    ],
    STUDENT: [
      {
        label: 'Accueil',
        to: '/etudiant/tableau-de-bord',
        icon: Home,
        activePrefixes: ['/etudiant/tableau-de-bord'],
      },
      {
        label: 'Explorer',
        to: '/etudiant/recherche',
        icon: Compass,
        activePrefixes: [
          '/etudiant/recherche',
          '/etudiant/bourses',
          '/bourses',
        ],
      },
      {
        label: 'Pour moi',
        to: '/etudiant/recommandations',
        icon: Sparkles,
        activePrefixes: [
          '/etudiant/recommandations',
          '/etudiant/eligibilite',
        ],
      },
      {
        label: 'Activités',
        to: '/etudiant/favoris',
        icon: Bookmark,
        activePrefixes: [
          '/etudiant/favoris',
          '/etudiant/invitations',
          '/etudiant/notifications',
        ],
      },
      {
        label: 'Profil',
        to: '/etudiant/profil',
        icon: User,
        activePrefixes: [
          '/etudiant/profil',
          '/etudiant/confidentialite',
          '/etudiant/devenir-partenaire',
        ],
      },
    ],
    ORGANIZATION: [
      { label: 'Accueil', to: '/organisme/tableau-de-bord', icon: Home },
      { label: 'Programmes', to: '/organisme/programmes', icon: FolderKanban },
      {
        label: 'Candidats',
        to: '/organisme/recherche-candidats',
        icon: Search,
      },
      { label: 'Dossiers', to: '/organisme/candidatures', icon: Users },
      { label: 'Profil', to: '/organisme/profil', icon: Building2 },
    ],
    CURATOR: [
      { label: 'Accueil', to: '/curateur/tableau-de-bord', icon: Home },
      { label: 'Annonces', to: '/curateur/annonces', icon: FileSearch },
      { label: 'Sources', to: '/curateur/sources', icon: Database },
      { label: 'Doublons', to: '/curateur/doublons', icon: ShieldAlert },
      { label: 'Historique', to: '/curateur/historique', icon: History },
    ],
    ADMIN: [
      { label: 'Accueil', to: '/admin/tableau-de-bord', icon: Home },
      { label: 'Comptes', to: '/admin/utilisateurs', icon: Users },
      { label: 'Organismes', to: '/admin/organismes', icon: Building2 },
      { label: 'Bourses', to: '/admin/programmes', icon: FolderKanban },
      { label: 'Audit', to: '/admin/audit', icon: History },
    ],
  };

  const handleRoleSwitch = (role: UserRole, path: string) => {
    switchDemoRole(role);
    setMobileMenuOpen(false);
    setDemoMenuOpen(false);
    navigate(path);
  };

  const sections = navItemsByRole[workspaceRole];
  const mobileBottomItems = mobileBottomNavByRole[workspaceRole];

  const isNavItemActive = (item: { to: string; activePrefixes?: string[] }) => {
    if (item.activePrefixes && item.activePrefixes.length > 0) {
      return item.activePrefixes.some((prefix) =>
        location.pathname.startsWith(prefix)
      );
    }
    const [itemPath] = item.to.split('?');
    return location.pathname === itemPath;
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFD] text-[#253047]">
      {/* Barre latérale Desktop compacte (240px, affichée dès md >= 768px) */}
      <aside className="hidden md:flex md:flex-col md:w-60 md:fixed md:inset-y-0 bg-white border-r border-[#E6ECF5] z-30">
        {/* En-tête de marque */}
        <div className="h-15 px-5 border-b border-[#E6ECF5] flex items-center">
          <Link
            to="/"
            className="text-base font-bold text-[#203454] tracking-tight flex items-center gap-2.5"
          >
            <span className="w-7 h-7 rounded-lg bg-[#3457D5] text-white flex items-center justify-center text-xs font-bold shrink-0">
              SF
            </span>
            <span>SCHOLARFIND</span>
          </Link>
        </div>

        {/* Identité compacte de l'utilisateur / espace courant (cliquable pour l'étudiant) */}
        <Link
          to={workspaceRole === 'STUDENT' ? '/etudiant/profil' : '#'}
          className="px-4 py-3 border-b border-[#E6ECF5] flex items-center gap-3 hover:bg-[#F8FAFD] transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-[#3457D5] text-white font-bold text-xs flex items-center justify-center shrink-0">
            {roleLabels[workspaceRole].initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#253047] truncate">
              {roleLabels[workspaceRole].subtitle}
            </div>
            <div className="text-[11px] text-[#69768C] truncate">
              {workspaceRole === 'STUDENT' && currentStudent.targetStudyLevel
                ? `Objectif ${currentStudent.targetStudyLevel}`
                : roleLabels[workspaceRole].title}
            </div>
          </div>
        </Link>

        {/* Liens de navigation */}
        <nav
          aria-label={`Navigation ${roleLabels[workspaceRole].title}`}
          className="flex-1 overflow-y-auto px-3 py-4 space-y-4"
        >
          {sections.map((sec) => (
            <div key={sec.sectionTitle}>
              <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#69768C]">
                {sec.sectionTitle}
              </div>
              <div className="space-y-1">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#3457D5] text-white font-semibold'
                          : 'text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badgeCount !== undefined && item.badgeCount > 0 && (
                        <span
                          className={`ml-2 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            active
                              ? 'bg-white text-[#3457D5]'
                              : 'bg-[#F5A17B]/20 text-[#203454]'
                          }`}
                        >
                          {item.badgeCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Menu compact réservé à la démonstration (masqué en mode API réel) */}
        {!isRealMode && (
        <div className="p-3 border-t border-[#E6ECF5] bg-[#F8FAFD]">
          <button
            type="button"
            onClick={() => setDemoMenuOpen(!demoMenuOpen)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#69768C] hover:text-[#253047] hover:bg-white transition-colors cursor-pointer"
          >
            <span>Menu démonstration</span>
            {demoMenuOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>

          {demoMenuOpen && (
            <div className="mt-2 pt-2 border-t border-[#E6ECF5] space-y-2.5">
              {workspaceRole === 'STUDENT' && (
                <div>
                  <label
                    htmlFor="demo-student-switcher"
                    className="block text-[11px] font-medium text-[#69768C] mb-1"
                  >
                    Profil étudiant actif :
                  </label>
                  <select
                    id="demo-student-switcher"
                    value={currentUser.id}
                    onChange={(e) => switchDemoUser(e.target.value)}
                    className="w-full text-xs bg-white border border-[#E6ECF5] rounded-lg px-2 py-1.5 text-[#253047] focus:outline-none focus:border-[#3457D5]"
                  >
                    {users
                      .filter((u) => u.role === 'STUDENT' || u.grantedRoles?.includes('STUDENT'))
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {workspaceRole === 'ORGANIZATION' && (
                <div>
                  <label
                    htmlFor="demo-org-switcher"
                    className="block text-[11px] font-medium text-[#69768C] mb-1"
                  >
                    Organisme actif :
                  </label>
                  <select
                    id="demo-org-switcher"
                    value={currentUser.id}
                    onChange={(e) => switchDemoUser(e.target.value)}
                    className="w-full text-xs bg-white border border-[#E6ECF5] rounded-lg px-2 py-1.5 text-[#253047]"
                  >
                    {users
                      .filter((u) => u.role === 'ORGANIZATION' || u.grantedRoles?.includes('ORGANIZATION'))
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <div className="text-[11px] font-medium text-[#69768C] mb-1">
                  Changer d’espace :
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => handleRoleSwitch('USER', '/account')}
                    className={`col-span-2 px-2 py-1 rounded-lg text-[11px] font-medium text-left border cursor-pointer ${
                      workspaceRole === 'USER'
                        ? 'bg-[#3457D5] text-white border-[#3457D5]'
                        : 'bg-white text-[#253047] border-[#E6ECF5]'
                    }`}
                  >
                    Mon compte (USER)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRoleSwitch('STUDENT', '/etudiant/tableau-de-bord')
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium text-left border cursor-pointer ${
                      workspaceRole === 'STUDENT'
                        ? 'bg-[#3457D5] text-white border-[#3457D5]'
                        : 'bg-white text-[#253047] border-[#E6ECF5]'
                    }`}
                  >
                    Étudiant
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRoleSwitch(
                        'ORGANIZATION',
                        '/organisme/tableau-de-bord'
                      )
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium text-left border cursor-pointer ${
                      workspaceRole === 'ORGANIZATION'
                        ? 'bg-[#3457D5] text-white border-[#3457D5]'
                        : 'bg-white text-[#253047] border-[#E6ECF5]'
                    }`}
                  >
                    Organisme
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRoleSwitch('CURATOR', '/curateur/tableau-de-bord')
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium text-left border cursor-pointer ${
                      workspaceRole === 'CURATOR'
                        ? 'bg-[#3457D5] text-white border-[#3457D5]'
                        : 'bg-white text-[#253047] border-[#E6ECF5]'
                    }`}
                  >
                    Curateur
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleRoleSwitch('ADMIN', '/admin/tableau-de-bord')
                    }
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium text-left border cursor-pointer ${
                      workspaceRole === 'ADMIN'
                        ? 'bg-[#3457D5] text-white border-[#3457D5]'
                        : 'bg-white text-[#253047] border-[#E6ECF5]'
                    }`}
                  >
                    Administrateur
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={resetDemoData}
                className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-[#69768C] hover:text-[#253047] bg-white border border-[#E6ECF5] rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Réinitialiser la démo
              </button>
            </div>
          )}
        </div>
        )}
      </aside>

      {/* Colonne principale */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        {/* Barre supérieure épurée (sans badge Profil privé permanent + Avatar avec menu déroulant) */}
        <header className="h-14 sm:h-15 bg-white border-b border-[#E6ECF5] px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/"
              aria-label="Accueil SCHOLARFIND"
              className="md:hidden w-8 h-8 rounded-lg bg-[#3457D5] text-white flex items-center justify-center text-xs font-bold shrink-0"
            >
              SF
            </Link>
            <div className="text-xs text-[#69768C] truncate">
              <span className="font-semibold text-[#203454]">
                {roleLabels[workspaceRole].title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Bouton de basculement rapide d'espace lorsque le compte dispose de plusieurs espaces autorisés */}
            {hasMultipleWorkspacesOrOrgs && (
              <button
                type="button"
                onClick={() => {
                  const nextWorkspace =
                    selectableWorkspaces.find((w) => w !== workspaceRole) ||
                    (activeOrgMemberships.length > 1 ? 'ORGANIZATION' : workspaceRole);
                  void handleAuthorizedWorkspaceSwitch(
                    nextWorkspace,
                    nextWorkspace === 'ORGANIZATION'
                      ? activeOrgMemberships.find(
                          (m) => m.organizationId !== currentUser.activeOrganizationId
                        )?.organizationId || activeOrgMemberships[0]?.organizationId
                      : undefined
                  );
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] rounded-xl border border-[#3457D5] bg-[#EBF0FF]/70 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#3457D5] hover:bg-[#3457D5] hover:text-white transition-colors cursor-pointer"
                data-testid="header-workspace-switcher-btn"
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {selectableWorkspaces.length === 2
                    ? `Basculer vers ${getWorkspaceDisplayLabel(
                        selectableWorkspaces.find((w) => w !== workspaceRole) ||
                          workspaceRole
                      )}`
                    : 'Changer d’espace'}
                </span>
                <span className="sm:hidden">Espace</span>
              </button>
            )}

            {workspaceRole === 'STUDENT' && (
              <Link
                to="/etudiant/notifications"
                aria-label="Notifications"
                className="relative min-w-[40px] min-h-[40px] sm:min-w-[38px] sm:min-h-[38px] flex items-center justify-center rounded-full bg-[#F8FAFD] border border-[#E6ECF5] text-[#253047] hover:text-[#3457D5]"
              >
                <Bell className="w-4 h-4" />
                {studentUnreadNotifs > 0 && (
                  <span className="w-2 h-2 rounded-full bg-[#F5A17B] absolute top-2 right-2" />
                )}
              </Link>
            )}

            {workspaceRole === 'ORGANIZATION' && (
              <span
                className={`hidden lg:inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full font-semibold ${
                  currentOrganization.isVerified
                    ? 'bg-[#DDF5EB] text-[#14533C]'
                    : 'bg-[#F5A17B]/25 text-[#9A3412]'
                }`}
              >
                {currentOrganization.isVerified
                  ? 'Organisme vérifié'
                  : 'Vérification en attente'}
              </span>
            )}

            {/* Bouton mobile pour ouvrir le tiroir complet de navigation + menu de démonstration */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={isRealMode ? 'Menu de navigation' : 'Menu navigation et démonstration'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#E6ECF5] bg-[#F8FAFD] text-xs font-semibold text-[#203454] flex items-center gap-1 cursor-pointer"
            >
              <span>Menu</span>
              {mobileMenuOpen ? (
                <X className="w-3.5 h-3.5 text-[#3457D5]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#69768C]" />
              )}
            </button>

            {/* Avatar de l'utilisateur avec menu déroulant */}
            <div className="relative" ref={avatarRef}>
              <button
                type="button"
                onClick={() => setAvatarDropdownOpen(!avatarDropdownOpen)}
                aria-label="Menu de mon profil"
                aria-expanded={avatarDropdownOpen}
                className="flex items-center gap-1.5 sm:gap-2 min-h-[40px] p-1 pr-2 sm:pr-2.5 rounded-full bg-[#F8FAFD] hover:bg-[#E6ECF5]/60 border border-[#E6ECF5] transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-[#3457D5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {roleLabels[workspaceRole].initials}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#203454] max-w-[120px] truncate">
                  {workspaceRole === 'STUDENT'
                    ? currentStudent.firstName
                    : roleLabels[workspaceRole].subtitle}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#69768C]" />
              </button>

              {avatarDropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-white border border-[#E6ECF5] rounded-2xl p-2 shadow-lg z-40 space-y-1"
                >
                  <div className="px-3 py-2 border-b border-[#E6ECF5] mb-1">
                    <div className="text-xs font-bold text-[#203454] truncate">
                      {roleLabels[workspaceRole].subtitle}
                    </div>
                    <div className="text-[11px] text-[#69768C] truncate">
                      {isRealMode
                        ? currentUser.email
                        : workspaceRole === 'STUDENT'
                        ? `${currentStudent.currentStudyLevel || 'Étudiant'} · Objectif ${currentStudent.targetStudyLevel || 'Bourse'}`
                        : roleLabels[workspaceRole].title}
                    </div>
                    {isRealMode && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <span className="rounded bg-[#EBF0FF] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#3457D5]">
                          {currentUser.activeWorkspace || currentUser.role}
                        </span>
                        {currentUser.emailVerified === false && (
                          <span className="rounded bg-[#F5A17B]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#9A3412]">
                            Email non vérifié
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sélecteur unifié 5 espaces & multi-organismes (POST /auth/workspace/switch — réel et mock) */}
                  {hasMultipleWorkspacesOrOrgs && (
                    <div
                      className="pb-1.5 mb-1 border-b border-[#E6ECF5] space-y-1"
                      data-testid="avatar-workspace-switcher-list"
                    >
                      <div className="px-3 pt-1 text-[10px] font-bold uppercase tracking-wider text-[#69768C]">
                        Mes espaces autorisés
                      </div>
                      {selectableWorkspaces
                        .filter((ws) => ws !== 'ORGANIZATION')
                        .map((ws) => {
                          const isCurrentWs = workspaceRole === ws;
                          return (
                            <button
                              key={ws}
                              type="button"
                              role="menuitem"
                              disabled={isCurrentWs}
                              onClick={() => void handleAuthorizedWorkspaceSwitch(ws)}
                              className={`w-full min-h-[44px] sm:min-h-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors text-left ${
                                isCurrentWs
                                  ? 'bg-[#3457D5] text-white cursor-default'
                                  : 'text-[#3457D5] bg-[#EBF0FF]/70 hover:bg-[#EBF0FF] cursor-pointer'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <Repeat className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {getWorkspaceDisplayLabel(ws)}
                                </span>
                              </span>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-mono ${
                                  isCurrentWs
                                    ? 'bg-white/20 text-white'
                                    : 'bg-white text-[#3457D5]'
                                }`}
                              >
                                {ws}
                              </span>
                            </button>
                          );
                        })}

                      {selectableWorkspaces.includes('ORGANIZATION') &&
                        (activeOrgMemberships.length > 0 ? (
                          activeOrgMemberships.map((mem) => {
                            const isCurrentOrg =
                              workspaceRole === 'ORGANIZATION' &&
                              (currentUser.activeOrganizationId ||
                                currentOrganization.id) === mem.organizationId;
                            return (
                              <button
                                key={mem.membershipId}
                                type="button"
                                role="menuitem"
                                disabled={isCurrentOrg}
                                onClick={() =>
                                  void handleAuthorizedWorkspaceSwitch(
                                    'ORGANIZATION',
                                    mem.organizationId
                                  )
                                }
                                className={`w-full min-h-[44px] sm:min-h-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-colors text-left ${
                                  isCurrentOrg
                                    ? 'bg-[#14533C] text-white cursor-default'
                                    : 'text-[#14533C] bg-[#DDF5EB]/60 hover:bg-[#DDF5EB] cursor-pointer'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">
                                    {mem.organizationName}
                                  </span>
                                </span>
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-mono ${
                                    isCurrentOrg
                                      ? 'bg-white/20 text-white'
                                      : 'bg-white text-[#14533C]'
                                  }`}
                                >
                                  {mem.memberRole}
                                </span>
                              </button>
                            );
                          })
                        ) : (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() =>
                              void handleAuthorizedWorkspaceSwitch('ORGANIZATION')
                            }
                            className="w-full min-h-[44px] sm:min-h-0 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#14533C] bg-[#DDF5EB]/60 hover:bg-[#DDF5EB] transition-colors cursor-pointer text-left"
                          >
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Espace Organisme</span>
                          </button>
                        ))}
                    </div>
                  )}

                  {workspaceRole === 'USER' ? (
                    <Link
                      to="/account"
                      role="menuitem"
                      className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-medium text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5] transition-colors"
                    >
                      <User className="w-4 h-4 text-[#3457D5]" />
                      <span>Mon compte</span>
                    </Link>
                  ) : workspaceRole === 'STUDENT' ? (
                    <>
                      <Link
                        to="/etudiant/profil"
                        role="menuitem"
                        className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-medium text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5] transition-colors"
                      >
                        <User className="w-4 h-4 text-[#3457D5]" />
                        <span>Mon profil</span>
                      </Link>
                      <Link
                        to="/etudiant/profil?mode=edit&step=4"
                        role="menuitem"
                        className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-medium text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5] transition-colors"
                      >
                        <SlidersHorizontal className="w-4 h-4 text-[#69768C]" />
                        <span>Mes préférences</span>
                      </Link>
                      <Link
                        to="/etudiant/confidentialite"
                        role="menuitem"
                        className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-medium text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5] transition-colors"
                      >
                        <Settings className="w-4 h-4 text-[#69768C]" />
                        <span>Confidentialité & Visibilité</span>
                      </Link>
                      <Link
                        to="/etudiant/devenir-partenaire"
                        role="menuitem"
                        className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-semibold text-[#3457D5] hover:bg-[#EBF0FF]/50 transition-colors"
                      >
                        <Building2 className="w-4 h-4 text-[#3457D5]" />
                        <span>Devenir un organisme partenaire</span>
                      </Link>
                    </>
                  ) : workspaceRole === 'ORGANIZATION' ? (
                    <>
                      <Link
                        to="/organisme/profil"
                        role="menuitem"
                        className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-medium text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5] transition-colors"
                      >
                        <Building2 className="w-4 h-4 text-[#3457D5]" />
                        <span>Profil organisme</span>
                      </Link>
                      <Link
                        to="/organisme/abonnement"
                        role="menuitem"
                        className="flex items-center gap-2.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-xl text-xs font-medium text-[#253047] hover:bg-[#F8FAFD] hover:text-[#3457D5] transition-colors"
                      >
                        <CreditCard className="w-4 h-4 text-[#69768C]" />
                        <span>Abonnements & facturation</span>
                      </Link>
                    </>
                  ) : null}

                  <div className="pt-1 mt-1 border-t border-[#E6ECF5]">
                    <button
                      type="button"
                      onClick={handleLogout}
                      role="menuitem"
                      className="w-full min-h-[44px] sm:min-h-0 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#B42318] hover:bg-[#B42318]/10 transition-colors cursor-pointer text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Déconnexion</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Tiroir mobile complet : toutes les routes de l'espace actif + bascule d'espace + menu démonstration */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-[#E6ECF5] px-4 py-4 space-y-4 z-30 shadow-md max-h-[80dvh] overflow-y-auto">
            {/* Bascule d'espace unifiée mobile (5 espaces + multi-organismes) */}
            {hasMultipleWorkspacesOrOrgs && (
              <div
                className="pb-3 border-b border-[#E6ECF5] space-y-1.5"
                data-testid="mobile-workspace-switcher-list"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#69768C]">
                  Mes espaces autorisés
                </div>
                {selectableWorkspaces
                  .filter((ws) => ws !== 'ORGANIZATION')
                  .map((ws) => {
                    const isCurrentWs = workspaceRole === ws;
                    return (
                      <button
                        key={ws}
                        type="button"
                        disabled={isCurrentWs}
                        onClick={() => void handleAuthorizedWorkspaceSwitch(ws)}
                        className={`w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                          isCurrentWs
                            ? 'border-[#3457D5] bg-[#3457D5] text-white'
                            : 'border-[#3457D5] bg-[#EBF0FF] text-[#3457D5]'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Repeat className="w-4 h-4 shrink-0" />
                          <span className="truncate">
                            {getWorkspaceDisplayLabel(ws)}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] shrink-0">{ws}</span>
                      </button>
                    );
                  })}
                {selectableWorkspaces.includes('ORGANIZATION') &&
                  activeOrgMemberships.map((mem) => {
                    const isCurrentOrg =
                      workspaceRole === 'ORGANIZATION' &&
                      (currentUser.activeOrganizationId ||
                        currentOrganization.id) === mem.organizationId;
                    return (
                      <button
                        key={mem.membershipId}
                        type="button"
                        disabled={isCurrentOrg}
                        onClick={() =>
                          void handleAuthorizedWorkspaceSwitch(
                            'ORGANIZATION',
                            mem.organizationId
                          )
                        }
                        className={`w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                          isCurrentOrg
                            ? 'border-[#14533C] bg-[#14533C] text-white'
                            : 'border-[#14533C]/40 bg-[#DDF5EB] text-[#14533C]'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <Building2 className="w-4 h-4 shrink-0" />
                          <span className="truncate">{mem.organizationName}</span>
                        </span>
                        <span className="font-mono text-[10px] shrink-0">
                          {mem.memberRole}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}

            {/* Navigation complète de l'espace courant (accès à 100% des pages sur mobile) */}
            <div className="space-y-3">
              {sections.map((sec) => (
                <div key={sec.sectionTitle}>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#69768C] mb-1.5">
                    {sec.sectionTitle}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {sec.items.map((item) => {
                      const Icon = item.icon;
                      const active = isNavItemActive(item);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#3457D5] text-white font-semibold'
                              : 'text-[#253047] bg-[#F8FAFD] hover:bg-[#EBF0FF]/60'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badgeCount !== undefined && item.badgeCount > 0 && (
                            <span
                              className={`ml-2 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                active
                                  ? 'bg-white text-[#3457D5]'
                                  : 'bg-[#F5A17B]/20 text-[#203454]'
                              }`}
                            >
                              {item.badgeCount}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Section Démonstration (masquée en mode API réel) */}
            {!isRealMode && (
            <div className="pt-3 border-t border-[#E6ECF5] space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#69768C]">
                Menu démonstration
              </div>
              {workspaceRole === 'STUDENT' && (
                <div>
                  <label
                    htmlFor="mobile-demo-student"
                    className="block text-[11px] text-[#69768C] mb-1"
                  >
                    Profil étudiant actif :
                  </label>
                  <select
                    id="mobile-demo-student"
                    value={currentUser.id}
                    onChange={(e) => switchDemoUser(e.target.value)}
                    className="w-full min-h-[44px] text-xs bg-[#F8FAFD] border border-[#E6ECF5] rounded-xl px-3 py-2 text-[#253047]"
                  >
                    {users
                      .filter(
                        (u) =>
                          u.role === 'STUDENT' ||
                          u.grantedRoles?.includes('STUDENT')
                      )
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              {workspaceRole === 'ORGANIZATION' && (
                <div>
                  <label
                    htmlFor="mobile-demo-org"
                    className="block text-[11px] text-[#69768C] mb-1"
                  >
                    Organisme actif :
                  </label>
                  <select
                    id="mobile-demo-org"
                    value={currentUser.id}
                    onChange={(e) => switchDemoUser(e.target.value)}
                    className="w-full min-h-[44px] text-xs bg-[#F8FAFD] border border-[#E6ECF5] rounded-xl px-3 py-2 text-[#253047]"
                  >
                    {users
                      .filter(
                        (u) =>
                          u.role === 'ORGANIZATION' ||
                          u.grantedRoles?.includes('ORGANIZATION')
                      )
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('USER', '/account')}
                  className={`col-span-2 min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                    workspaceRole === 'USER'
                      ? 'bg-[#3457D5] text-white border-[#3457D5]'
                      : 'border-[#E6ECF5] bg-[#F8FAFD] text-[#253047]'
                  }`}
                >
                  Mon compte (USER)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleRoleSwitch('STUDENT', '/etudiant/tableau-de-bord')
                  }
                  className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                    workspaceRole === 'STUDENT'
                      ? 'bg-[#3457D5] text-white border-[#3457D5]'
                      : 'border-[#E6ECF5] bg-[#F8FAFD] text-[#253047]'
                  }`}
                >
                  Étudiant
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleRoleSwitch(
                      'ORGANIZATION',
                      '/organisme/tableau-de-bord'
                    )
                  }
                  className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                    workspaceRole === 'ORGANIZATION'
                      ? 'bg-[#3457D5] text-white border-[#3457D5]'
                      : 'border-[#E6ECF5] bg-[#F8FAFD] text-[#253047]'
                  }`}
                >
                  Organisme
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleRoleSwitch('CURATOR', '/curateur/tableau-de-bord')
                  }
                  className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                    workspaceRole === 'CURATOR'
                      ? 'bg-[#3457D5] text-white border-[#3457D5]'
                      : 'border-[#E6ECF5] bg-[#F8FAFD] text-[#253047]'
                  }`}
                >
                  Curateur
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleRoleSwitch('ADMIN', '/admin/tableau-de-bord')
                  }
                  className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer ${
                    workspaceRole === 'ADMIN'
                      ? 'bg-[#3457D5] text-white border-[#3457D5]'
                      : 'border-[#E6ECF5] bg-[#F8FAFD] text-[#253047]'
                  }`}
                >
                  Admin
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setMobileMenuOpen(false);
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#69768C] hover:text-[#253047] bg-[#F8FAFD] border border-[#E6ECF5] rounded-xl cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser la démo
              </button>
            </div>
            )}
          </div>
        )}

        {/* Toast de confirmation */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 bg-[#203454] text-white px-4 py-3 rounded-xl text-xs font-medium max-w-md shadow-md"
          >
            {toastMessage}
          </div>
        )}

        {/* Contenu principal exploitant pleinement l'espace horizontal */}
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-10 max-w-7xl w-full mx-auto min-w-0">
          <Outlet />
        </main>

        {/* Navigation inférieure Mobile-First uniquement sur smartphone (< 768px) */}
        <nav
          aria-label="Navigation rapide mobile"
          className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#E6ECF5] px-1 pt-1.5 pb-safe grid grid-cols-5 gap-0.5 z-30 shadow-[0_-2px_10px_rgba(32,52,84,0.04)]"
        >
          {mobileBottomItems.map((navItem) => {
            const Icon = navItem.icon;
            const active = isNavItemActive(navItem);
            return (
              <Link
                key={navItem.to}
                to={navItem.to}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-0 min-h-[48px] px-1 py-1 rounded-xl text-[10px] sm:text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[#3457D5] bg-[#3457D5]/10 font-semibold'
                    : 'text-[#69768C] hover:text-[#203454]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate max-w-full">{navItem.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
