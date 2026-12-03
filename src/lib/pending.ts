import type { SubmitFunction } from '$app/forms';

/**
 * `use:enhance={pending}` for small staff forms (Accept, Received, Assign…). While the request is
 * in flight the form gets `aria-busy="true"`: app.css shows a spinner on its button and
 * staff.css blocks a second click. Plain DOM attribute, not component state, so one helper
 * serves every form on a page. Keeps SvelteKit's default `update()` behaviour.
 */
export const pending: SubmitFunction = ({ formElement }) => {
	formElement.setAttribute('aria-busy', 'true');
	return async ({ update }) => {
		try {
			await update();
		} finally {
			formElement.removeAttribute('aria-busy');
		}
	};
};
