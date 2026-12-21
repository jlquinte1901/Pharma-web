import { useEffect, useState } from 'react'
import {
  BarChart3,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Pill,
  ScrollText,
  ShieldCheck,
  Upload,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useLogout } from '@/shared/domain/session/api/authMutations'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import type { Membership, Me } from '@/shared/domain/session/model/types'
import type { Branch } from '@/areas/portal/model/branch/types'
import { useBranches } from '@/areas/portal/api/useBranches'
import { visibleBranchesFor } from '@/areas/portal/model/workspace/visibleBranches'
import { organizationPath, routes, workspacePath } from '@/shared/lib/routes'
import { Button, buttonVariants } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'

type NavItem = {
  label: string
  icon: LucideIcon
  permission?: string
  ownerOnly?: boolean
  soon?: boolean
  section:
    'dashboard' | 'inventory' | 'branches' | 'imports' | 'staff' | 'reports' | 'catalog' | 'audit'
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', icon: LayoutDashboard, section: 'dashboard' },
  { label: 'Inventory', icon: Package, permission: 'inventory.view', section: 'inventory' },
  {
    label: 'Branches',
    icon: Building2,
    permission: 'organization.manage',
    section: 'branches',
  },
  {
    label: 'Imports',
    icon: Upload,
    permission: 'inventory.import',
    section: 'imports',
  },
  {
    label: 'Staff',
    icon: Users,
    permission: 'staff.manage',
    ownerOnly: true,
    section: 'staff',
  },
  {
    label: 'Reports',
    icon: BarChart3,
    permission: 'reports.view',
    ownerOnly: true,
    section: 'reports',
  },
  {
    label: 'Catalog',
    icon: Pill,
    ownerOnly: true,
    section: 'catalog',
  },
  {
    label: 'Audit log',
    icon: ScrollText,
    permission: 'audit.view',
    ownerOnly: true,
    section: 'audit',
  },
]

function canUse(membership: Membership, permission?: string, ownerOnly?: boolean): boolean {
  if (ownerOnly && membership.role !== 'owner') {
    return false
  }

  if (!permission) {
    return true
  }

  return membership.role === 'owner' || membership.permissions.includes(permission)
}

function SidebarContent({
  me,
  membership,
  branches,
  activeOrganizationId,
  activeBranchId,
  onNavigate,
}: {
  me: Me
  membership: Membership
  branches: Branch[]
  activeOrganizationId: string
  activeBranchId: string
  onNavigate?: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const logout = useLogout()
  const branchesBase = `${organizationPath(activeOrganizationId)}/branches`
  const dashboardPath = `${organizationPath(activeOrganizationId)}/dashboard`
  const inventoryBranchId = activeBranchId || branches[0]?.id || ''
  const inventoryPath = inventoryBranchId
    ? `${workspacePath(activeOrganizationId, inventoryBranchId)}/inventory`
    : null
  const importsPath = inventoryBranchId
    ? `${workspacePath(activeOrganizationId, inventoryBranchId)}/imports`
    : null
  const organizationBase = organizationPath(activeOrganizationId)
  const staffPath = `${organizationBase}/staff`
  const reportsPath = `${organizationBase}/reports`
  const catalogPath = `${organizationBase}/catalog-suggestions`
  const auditPath = `${organizationBase}/audit-logs`

  function targetFor(section: NavItem['section']): string | null {
    if (section === 'dashboard') {
      return dashboardPath
    }

    if (section === 'inventory') {
      return inventoryPath
    }

    if (section === 'imports') {
      return importsPath
    }

    if (section === 'branches') {
      return branchesBase
    }

    if (section === 'staff') {
      return staffPath
    }

    if (section === 'reports') {
      return reportsPath
    }

    if (section === 'catalog') {
      return catalogPath
    }

    if (section === 'audit') {
      return auditPath
    }

    return null
  }

  function isActive(section: NavItem['section']): boolean {
    if (section === 'dashboard') {
      return location.pathname === dashboardPath
    }

    if (section === 'inventory') {
      return inventoryPath !== null && location.pathname.startsWith(inventoryPath)
    }

    if (section === 'imports') {
      return importsPath !== null && location.pathname.startsWith(importsPath)
    }

    if (section === 'branches') {
      return (
        location.pathname === branchesBase ||
        location.pathname === `${branchesBase}/new` ||
        /\/branches\/[^/]+\/edit$/.test(location.pathname)
      )
    }

    if (section === 'staff') {
      return location.pathname.startsWith(staffPath)
    }

    if (section === 'reports') {
      return location.pathname.startsWith(reportsPath)
    }

    if (section === 'catalog') {
      return location.pathname.startsWith(catalogPath)
    }

    if (section === 'audit') {
      return location.pathname.startsWith(auditPath)
    }

    return false
  }

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-4">
      <div>
        <Link
          className="text-sm font-semibold tracking-tight"
          to={routes.home}
          onClick={onNavigate}
        >
          PharmaSpot
        </Link>
        <p className="text-xs text-muted-foreground">Pharmacy portal</p>
      </div>

      <div className="space-y-2">
        <select
          aria-label="Organization"
          className="h-9 w-full rounded-md border bg-background px-2 text-sm"
          value={activeOrganizationId}
          onChange={(event) => {
            onNavigate?.()
            navigate(`${organizationPath(event.target.value)}/dashboard`)
          }}
        >
          {me.memberships.map((item) => (
            <option key={item.organization.id} value={item.organization.id}>
              {item.organization.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Branch"
          className="h-9 w-full rounded-md border bg-background px-2 text-sm"
          value={activeBranchId}
          disabled={branches.length === 0}
          onChange={(event) => {
            if (event.target.value === '') {
              return
            }

            onNavigate?.()
            navigate(workspacePath(activeOrganizationId, event.target.value))
          }}
        >
          {activeBranchId === '' && branches.length > 0 ? (
            <option value="">Select branch…</option>
          ) : null}
          {branches.length === 0 ? <option value="">No branches yet</option> : null}
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label="Portal navigation" className="flex-1 space-y-1">
        {NAV_ITEMS.filter((item) => canUse(membership, item.permission, item.ownerOnly)).map(
          (item) => {
            const Icon = item.icon
            const target = targetFor(item.section)
            const active = isActive(item.section)

            if (item.soon || target === null) {
              return (
                <div
                  key={item.label}
                  aria-disabled="true"
                  className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-muted-foreground/70"
                >
                  <Icon aria-hidden="true" className="size-4" />
                  <span>{item.label}</span>
                  {item.soon ? (
                    <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase">
                      Soon
                    </span>
                  ) : null}
                </div>
              )
            }

            return (
              <Link
                key={item.label}
                to={target}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                {item.label}
              </Link>
            )
          },
        )}
      </nav>

      <div className="space-y-2 border-t pt-3">
        <Link
          className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          to={routes.security}
          onClick={onNavigate}
        >
          <ShieldCheck aria-hidden="true" className="size-4" />
          Two-factor security
        </Link>

        {me.is_platform_admin ? (
          <Link
            className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            to={routes.admin}
            onClick={onNavigate}
          >
            Platform admin
          </Link>
        ) : null}

        <div className="rounded-md bg-muted/50 px-2.5 py-2">
          <p className="truncate text-sm font-medium">{me.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {membership.role} · {me.email}
          </p>
        </div>

        <Button
          className="w-full justify-start"
          size="sm"
          variant="outline"
          disabled={logout.isPending}
          onClick={() => {
            logout.mutate(undefined, {
              onSettled: () => navigate(routes.login, { replace: true }),
            })
          }}
        >
          <LogOut aria-hidden="true" />
          {logout.isPending ? 'Signing out…' : 'Sign out'}
        </Button>
      </div>
    </div>
  )
}

export function PortalLayout() {
  const me = useMe()
  const { organizationId = '', branchId = '' } = useParams()
  const location = useLocation()
  const branches = useBranches(organizationId)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!mobileOpen) {
      return
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  if (!me.data) {
    return null
  }

  const membership = me.data.memberships.find((item) => item.organization.id === organizationId)

  if (!membership) {
    return null
  }

  if (branches.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading workspace…</p>
  }

  if (branches.isError) {
    return <p className="p-8 text-sm text-destructive">{branches.error.message}</p>
  }

  const visibleBranches = visibleBranchesFor(me.data, organizationId, branches.data)
  const activeBranch = visibleBranches.find((branch) => branch.id === branchId) ?? null
  const resolvedBranchId = activeBranch?.id ?? ''

  return (
    <div className="min-h-svh bg-muted/20">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-card lg:block">
        <SidebarContent
          me={me.data}
          membership={membership}
          branches={visibleBranches}
          activeOrganizationId={organizationId}
          activeBranchId={resolvedBranchId}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r bg-card shadow-xl">
            <div className="flex justify-end p-2">
              <Button
                size="icon"
                variant="ghost"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <SidebarContent
              me={me.data}
              membership={membership}
              branches={visibleBranches}
              activeOrganizationId={organizationId}
              activeBranchId={resolvedBranchId}
              onNavigate={() => setMobileOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur">
          <Button
            size="icon"
            variant="ghost"
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {activeBranch?.name ?? membership.organization.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {activeBranch
                ? `${activeBranch.address.city_municipality}, ${activeBranch.address.province}`
                : visibleBranches.length === 0
                  ? 'Add a branch to start inventory'
                  : 'Needs update dashboard'}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link className={buttonVariants({ size: 'sm', variant: 'ghost' })} to={routes.home}>
              Public search
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-6xl p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
