<script lang="ts">
	import { navigating, page } from '$app/state';
	import { PUBLIC_SCHOOL_NAME } from '$app/env/public';
	import seal48 from '#lib/assets/seal-48.webp';
	import seal96 from '#lib/assets/seal-96.webp';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const allLinks: { href: string; label: string; exact?: boolean; roles?: string[] }[] = [
		{ href: '/staff', label: 'Dashboard', exact: true },
		{ href: '/staff/applications', label: 'Applications', roles: ['REGISTRAR', 'DEAN'] },
		{ href: '/staff/cashier', label: 'Cashier', roles: ['CASHIER'] },
		{ href: '/staff/classes', label: 'Classes & slots' }
	];

	// Show only what this account can open (ADMIN sees everything). The server still checks.
	// While a temporary password must be changed, every other page redirects back, so hide them.
	let links = $derived(
		data.user?.mustChangePassword
			? []
			: allLinks.filter(
					(l) => !l.roles || data.user?.roles.some((r) => r === 'ADMIN' || l.roles!.includes(r))
				)
	);

	const isCurrent = (href: string, exact = false) =>
		exact ? page.url.pathname === href : page.url.pathname.startsWith(href);
</script>

<!-- Thin top bar while a staff page loads (only after 150 ms, so fast pages never flash it). -->
{#if navigating.to}<div class="nav-progress" aria-hidden="true"></div>{/if}

<div class="staff-shell">
	<nav class="staff-nav" aria-label="Staff">
		<a class="staff-brand" href="/staff">
			<img src={seal48} srcset="{seal48} 1x, {seal96} 2x" width="36" height="36" alt="" />
			<div>
				<strong>{PUBLIC_SCHOOL_NAME}</strong>
				<span>Student Records</span>
			</div>
		</a>

		<!-- A column on desktops; a swipeable strip under the top bar on phones (staff.css). -->
		<div class="nav-links">
			{#if links.length > 0}
				<p class="nav-section">Enrollment</p>
				{#each links as link (link.href)}
					<a
						class="nav-link"
						href={link.href}
						aria-current={isCurrent(link.href, link.exact) ? 'page' : undefined}>{link.label}</a
					>
				{/each}
			{/if}

			<p class="nav-section">Account</p>
			<a
				class="nav-link"
				href="/staff/account/password"
				aria-current={isCurrent('/staff/account') ? 'page' : undefined}>Change password</a
			>
		</div>

		{#if data.user}
			<div class="staff-user">
				<strong>{data.user.displayName}</strong>
				<div class="roles">{data.user.roles.join(' · ')}</div>
				<form method="POST" action="/staff/logout">
					<button class="btn-sm">Sign out</button>
				</form>
			</div>
		{/if}
	</nav>

	<main class="staff-main">
		{@render children()}
	</main>
</div>
