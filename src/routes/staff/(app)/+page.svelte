<script lang="ts">
	import { STATUS_LABELS, formatDateTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Dashboard · Staff</title>
</svelte:head>

{#if !data.term}
	<h1>Dashboard</h1>
	<p class="muted">No terms set up yet. Run <code>npm run db:seed</code> for sample data.</p>
{:else}
	<div class="page-bar">
		<div>
			<h1>Dashboard</h1>
			<p class="muted">
				{data.term.label} · Enrollment {data.term.open ? 'open' : 'closed'}
			</p>
		</div>
		{#if data.canViewApplications}
			<a class="btn-sm" href="/staff/applications">View all applications</a>
		{:else if data.canUseCashier}
			<a class="btn-sm primary" href="/staff/cashier">Open cashier queue</a>
		{/if}
	</div>

	<!-- Counts link to the filtered list only for roles that can open it; otherwise plain tiles. -->
	{#snippet stat(label: string, value: number, query: string)}
		{#if data.canViewApplications}
			<a class="stat" href="/staff/applications{query}">
				<div class="label">{label}</div>
				<div class="value">{value}</div>
			</a>
		{:else}
			<div class="stat">
				<div class="label">{label}</div>
				<div class="value">{value}</div>
			</div>
		{/if}
	{/snippet}

	<div class="stats">
		{@render stat('All applications', data.total, '')}
		{#each Object.entries(data.byStatus) as [status, n] (status)}
			{@render stat(STATUS_LABELS[status] ?? status, n, `?status=${status}`)}
		{/each}
		{@render stat('Needs a section', data.needsSection, '?section=none')}
	</div>

	<div class={['detail-grid', !data.canViewApplications && 'single']}>
		{#if data.canViewApplications}
			<section class="panel">
				<h2>Latest applications</h2>
				{#if data.recent.length === 0}
					<p class="empty">No applications yet.</p>
				{:else}
					<table class="data">
						<thead>
							<tr><th>Name</th><th>Ref</th><th>Program</th><th>Status</th><th>Submitted</th></tr>
						</thead>
						<tbody>
							{#each data.recent as a (a.id)}
								<tr>
									<td>
										<a class="row-link" href="/staff/applications/{a.id}"
											>{a.lastName}, {a.firstName}</a
										>
									</td>
									<td class="mono">{a.refCode}</td>
									<td>{a.programCode}</td>
									<td><span class="pill {a.status}">{STATUS_LABELS[a.status]}</span></td>
									<td>{formatDateTime(a.submittedAt)}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
			</section>
		{/if}

		<section class="panel">
			<h2>Block sections</h2>
			{#if data.sections.length === 0}
				<p class="empty">No sections for this term.</p>
			{:else}
				<table class="data">
					<tbody>
						{#each data.sections as s (s.id)}
							<tr>
								<td><a class="row-link" href="/staff/classes?section={s.id}">{s.code}</a></td>
								<td>
									<div class={['fill', s.enrolled >= s.capacity && 'full']}>
										<progress max={s.capacity} value={s.enrolled}></progress>
										<span class="slots">
											{s.enrolled}/{s.capacity} · {s.capacity - s.enrolled} slots left
										</span>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>
	</div>
{/if}
