
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from '../../i18n/LocaleProvider.jsx';
import { submitBugReport, submitSuggestion } from '../../api/support.js';

const steps = [
  ['help.step1Title', 'help.step1Text'],
  ['help.step2Title', 'help.step2Text'],
  ['help.step3Title', 'help.step3Text'],
  ['help.step4Title', 'help.step4Text']
];

const issueStatuses = [
  ['help.statusLabelOpen', 'help.statusOpen'],
  ['help.statusLabelInProgress', 'help.statusInProgress'],
  ['help.statusLabelResolved', 'help.statusResolved'],
  ['help.statusLabelMerged', 'help.statusMerged']
];

const faqs = [
  ['help.faqLocationQuestion', 'help.faqLocationAnswer'],
  ['help.faqPhotoQuestion', 'help.faqPhotoAnswer'],
  ['help.faqSharedQuestion', 'help.faqSharedAnswer'],
  ['help.faqEditQuestion', 'help.faqEditAnswer'],
  ['help.faqVerificationQuestion', 'help.faqVerificationAnswer'],
  ['help.faqTimeQuestion', 'help.faqTimeAnswer']
];

const bugCategories = [
  'LOGIN_ISSUE',
  'PROFILE_ISSUE',
  'TECHNICAL_ERROR',
  'UI_DESIGN',
  'OTHER'
];

const suggestionCategories = [
  'NEW_FEATURE',
  'ACCESSIBILITY',
  'USER_EXPERIENCE',
  'GOVERNMENT_SERVICES',
  'OTHER'
];

const supportInputClass =
  'mt-2 min-h-11 w-full rounded-xl border border-[#d9ded5] bg-white px-3 py-2 text-sm text-[#24362a] transition placeholder:text-[#9aa39a] focus:border-[#477454] focus:outline-none focus:ring-4 focus:ring-[#477454]/10 disabled:cursor-not-allowed disabled:bg-[#f7f8f5]';

const supportButtonClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1d4933] px-5 text-sm font-semibold text-white transition hover:bg-[#163b29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2c77f] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

const initialBug = {
  title: '',
  category: 'TECHNICAL_ERROR',
  description: ''
};

const initialSuggestion = {
  title: '',
  category: 'USER_EXPERIENCE',
  description: ''
};

export default function HelpSupport() {
  const { t } = useTranslation();

  const [bug, setBug] = useState(initialBug);
  const [suggestion, setSuggestion] = useState(initialSuggestion);
  const [screenshot, setScreenshot] = useState(null);
  const [screenshotInputKey, setScreenshotInputKey] = useState(0);

  const [submission, setSubmission] = useState({
    busy: '',
    error: '',
    success: ''
  });

  async function handleSupportSubmit(event, kind) {
    event.preventDefault();

    if (submission.busy) return;

    setSubmission({
      busy: kind,
      error: '',
      success: ''
    });

    try {
      const result =
        kind === 'bug'
          ? await submitBugReport({
              ...bug,
              screenshot,
              route: window.location.pathname
            })
          : await submitSuggestion(suggestion);

      setSubmission({
        busy: '',
        error: '',
        success: t('help.submissionSuccess', {
          reference: result.referenceId
        })
      });

      if (kind === 'bug') {
        setBug({ ...initialBug });
        setScreenshot(null);
        setScreenshotInputKey((value) => value + 1);
      } else {
        setSuggestion({ ...initialSuggestion });
      }
    } catch {
      setSubmission({
        busy: '',
        error: t('help.submissionError'),
        success: ''
      });
    }
  }

  function handleScreenshotChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxSize = 3 * 1024 * 1024;

    if (!allowedTypes.includes(file.type) || file.size > maxSize) {
      event.target.value = '';
      setScreenshot(null);

      setSubmission((current) => ({
        ...current,
        error: t('help.screenshotError'),
        success: ''
      }));

      return;
    }

    setScreenshot(file);

    setSubmission((current) => ({
      ...current,
      error: '',
      success: ''
    }));
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#20382a]">
          {t('help.title')}
        </h1>
      </header>

      <section
        aria-labelledby="about-heading"
        className="overflow-hidden rounded-2xl border border-[#e5e2d5] bg-white shadow-sm"
      >
        <div className="border-b border-[#e5e2d5] bg-[#f7f8f5] p-5 sm:p-7">
          <p className="text-xl font-semibold tracking-normal text-[#9a7832]">
            ABOUT NamMakkal
          </p>

          <h2
            id="about-heading"
            className="mt-1 text-xs font-semibold text-[#20382a]"
          >
            Public services, made easier.
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#68736a]">
            NamMakkal helps citizens report local issues and follow their
            progress. It brings complaint submission, updates, and
            communication together in one place.
          </p>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-7">
          <InfoCard
            title="Citizen First"
            description="Built around citizens' needs and ease of access."
          />
          <InfoCard
            title="Transparency"
            description="Clear updates help citizens follow their complaints."
          />
          <InfoCard
            title="Better Together"
            description="Connecting citizens and public service teams."
          />
        </div>
      </section>

      <section
        aria-labelledby="report-help-heading"
        className="space-y-4 rounded-2xl border border-[#e5e2d5] bg-white p-5 shadow-sm sm:p-7"
      >
        <div>
          <h2
            id="report-help-heading"
            className="mt-1 text-xl font-semibold text-[#9a7832]"
          >
            {t('help.reportTitle')}
          </h2>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2">
          {steps.map(([titleKey, textKey]) => (
            <li
              key={titleKey}
              className="rounded-xl bg-[#f7f8f5] p-4"
            >
              <h3 className="text-sm font-semibold text-[#34483a]">
                {t(titleKey)}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#68736a]">
                {t(textKey)}
              </p>
            </li>
          ))}
        </ol>

        <Link
          to="/citizen/complaints/new"
          className="inline-flex min-h-11 items-center rounded-xl bg-[#1d4933] px-4 text-sm font-semibold text-white transition hover:bg-[#173d2b] focus:outline-none focus:ring-4 focus:ring-[#477454]/25"
        >
          {t('help.reportAction')}
        </Link>
      </section>

      <section
        aria-labelledby="tracking-help-heading"
        className="space-y-4 rounded-2xl border border-[#e5e2d5] bg-white p-5 shadow-sm sm:p-7"
      >
        <div>
          <h2
            id="tracking-help-heading"
            className="mt-1 text-xl font-semibold text-[#9a7832]"
          >
            {t('help.trackingTitle')}
          </h2>
        </div>

        <p className="text-sm leading-6 text-[#68736a]">
          {t('help.trackingPrefix')}
          <Link
            to="/citizen/complaints"
            className="font-semibold text-[#1d4933] underline underline-offset-2"
          >
            {t('navigation.complaints')}
          </Link>
          {t('help.trackingSuffix')}
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {issueStatuses.map(([statusKey, descriptionKey]) => (
            <article
              key={statusKey}
              className="rounded-xl border border-[#edf0e9] p-4"
            >
              <h3 className="text-sm font-semibold text-[#20382a]">
                {t(statusKey)}
              </h3>
              <p className="mt-1 text-sm leading-6 text-[#68736a]">
                {t(descriptionKey)}
              </p>
            </article>
          ))}
        </div>

        <p className="rounded-xl border border-[#e7d9b4] bg-[#fff9e9] px-4 py-3 text-sm leading-6 text-[#725a23]">
          {t('help.statusCaveat')}
        </p>
      </section>

      <section
        aria-labelledby="location-photo-heading"
        className="grid gap-4 md:grid-cols-2"
      >
        <article className="rounded-2xl border border-[#e5e2d5] bg-white p-5 shadow-sm sm:p-6">
          <h2
            id="location-photo-heading"
            className="text-lg font-semibold text-[#20382a]"
          >
            {t('help.photoTitle')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#68736a]">
            {t('help.photoText')}
          </p>
        </article>

        <article className="rounded-2xl border border-[#e5e2d5] bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-[#20382a]">
            {t('help.locationTitle')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#68736a]">
            {t('help.locationText')}
          </p>
        </article>
      </section>

      <section
        aria-labelledby="verification-help-heading"
        className="rounded-2xl border border-[#e5e2d5] bg-white p-5 shadow-sm sm:p-7"
      >
        <h2
          id="verification-help-heading"
          className="mt-1 text-xl font-semibold text-[#9a7832]"
        >
          {t('help.verificationTitle')}
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#68736a]">
          {t('help.verificationText')}
        </p>
      </section>

      <section aria-labelledby="faq-heading" className="space-y-3">
        <div>
          <h2
            id="faq-heading"
            className="mt-1 text-xl font-semibold text-[#9a7832]"
          >
            {t('help.faqTitle')}
          </h2>
        </div>

        <div className="space-y-2">
          {faqs.map(([questionKey, answerKey]) => (
            <details
              key={questionKey}
              className="group rounded-xl border border-[#e5e2d5] bg-white p-4 shadow-sm"
            >
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[#20382a] marker:text-[#1d4933] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#477454]/40">
                {t(questionKey)}
              </summary>
              <p className="pb-2 pt-1 text-sm leading-6 text-[#68736a]">
                {t(answerKey)}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Application feedback */}
      <section
        aria-labelledby="feedback-heading"
        className="space-y-5"
      >
        <div className="overflow-hidden rounded-2xl border border-[#dfe7dc] bg-[#f4f7f1]">
          <div className="flex items-start gap-4 p-5 sm:p-7">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e3ecdf] text-[#1d4933]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
                <path d="M8 12h8M8 8h5" />
              </svg>
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#9a7832]">
                HELP US IMPROVE
              </p>

              <h2
                id="feedback-heading"
                className="mt-1 text-xl font-semibold text-[#20382a]"
              >
                {t('help.feedbackTitle')}
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68736a]">
                Your feedback helps us improve the NamMakkal application.
                Report technical problems, share your experience, or suggest
                features that could make public services easier to access.
              </p>
            </div>
          </div>

          <div className="grid gap-3 border-t border-[#dfe7dc] bg-white/70 p-4 sm:grid-cols-2 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#fcece6] text-[#a34d35]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M12 9v4m0 4h.01M10.3 3.9 2.1 18a2 2 0 0 0 1.7 3h16.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#20382a]">
                  Report a problem
                </h3>
                <p className="mt-1 text-xs leading-5 text-[#68736a]">
                  Tell us about errors, login issues, or problems using the app.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#e7f0e4] text-[#1d4933]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
                  <path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#20382a]">
                  Suggest an improvement
                </h3>
                <p className="mt-1 text-xs leading-5 text-[#68736a]">
                  Share ideas for new features, accessibility, and a better experience.
                </p>
              </div>
            </div>
          </div>
        </div>

        {submission.error && (
          <p
            role="alert"
            className="rounded-xl border border-[#efd5ce] bg-[#fff5f2] px-4 py-3 text-sm text-[#8b3c2d]"
          >
            {submission.error}
          </p>
        )}

        {submission.success && (
          <p
            role="status"
            className="rounded-xl border border-[#d4e2d3] bg-[#f2f8f1] px-4 py-3 text-sm text-[#385743]"
          >
            {submission.success}
          </p>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <FeedbackForm
            kind="bug"
            title={t('help.problemTitle')}
            description="Found something that isn't working as expected? Let us know."
            values={bug}
            setValues={setBug}
            categories={bugCategories}
            onSubmit={handleSupportSubmit}
            screenshot
            screenshotInputKey={screenshotInputKey}
            screenshotSelected={Boolean(screenshot)}
            onScreenshotChange={handleScreenshotChange}
            busy={submission.busy}
            t={t}
          />

          <FeedbackForm
            kind="suggestion"
            title={t('help.suggestionTitle')}
            description="Have an idea that could make NamMakkal better? We'd love to hear it."
            values={suggestion}
            setValues={setSuggestion}
            categories={suggestionCategories}
            onSubmit={handleSupportSubmit}
            busy={submission.busy}
            t={t}
          />
        </div>
      </section>
    </div>
  );
}

function InfoCard({ title, description }) {
  return (
    <div className="rounded-xl bg-[#f7f8f5] p-4">
      <h3 className="text-sm font-semibold text-[#34483a]">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-[#68736a]">
        {description}
      </p>
    </div>
  );
}

function FeedbackForm({
  kind,
  title,
  description,
  values,
  setValues,
  categories,
  onSubmit,
  screenshot = false,
  screenshotInputKey,
  screenshotSelected,
  onScreenshotChange,
  busy,
  t
}) {
  const isBugReport = kind === 'bug';
  const isSubmitting = busy === kind;
  const isAnySubmitting = Boolean(busy);

  return (
    <form
      onSubmit={(event) => onSubmit(event, kind)}
      aria-busy={isSubmitting}
      className="flex flex-col gap-4 rounded-2xl border border-[#e5e2d5] bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="border-b border-[#edf0e9] pb-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-[#20382a]">
            {title}
          </h3>

          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            isBugReport
              ? 'bg-[#fcece6] text-[#934b36]'
              : 'bg-[#e8f0e5] text-[#315b3c]'
          }`}>
            {isBugReport ? 'Problem report' : 'Suggestion'}
          </span>
        </div>

        <p className="mt-2 text-sm leading-6 text-[#68736a]">
          {description}
        </p>
      </div>

      <label className="block text-sm font-semibold text-[#34483a]">
        {t('help.issueTitle')}
        <input
          required
          minLength={3}
          maxLength={160}
          value={values.title}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              title: event.target.value
            }))
          }
          className={supportInputClass}
        />
      </label>

      <label className="block text-sm font-semibold text-[#34483a]">
        {t('help.category')}
        <select
          required
          value={values.category}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              category: event.target.value
            }))
          }
          className={supportInputClass}
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {t(
                isBugReport
                  ? `help.bugCategories.${category}`
                  : `help.suggestionCategories.${category}`
              )}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-semibold text-[#34483a]">
        {t('help.description')}
        <textarea
          required
          minLength={10}
          maxLength={5000}
          rows={4}
          value={values.description}
          onChange={(event) =>
            setValues((current) => ({
              ...current,
              description: event.target.value
            }))
          }
          className={supportInputClass}
        />
      </label>

      {screenshot && (
        <label className="block text-sm font-semibold text-[#34483a]">
          {t('help.screenshot')}

          <input
            key={screenshotInputKey}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onScreenshotChange}
            className="mt-2 block min-h-11 w-full cursor-pointer rounded-lg border border-[#d8d5c8] bg-[#fafaf7] text-sm text-[#34483a] file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-l-lg file:border-0 file:border-r file:border-[#d8d5c8] file:bg-[#e9e6d9] file:px-4 file:py-2 file:font-semibold file:text-[#20382a] hover:file:bg-[#dedacb] focus:outline-none focus:ring-2 focus:ring-[#9a7832]"
          />

          <span className="mt-2 block text-xs font-normal text-[#7b857b]">
            JPG, PNG or WebP. Maximum file size: 3 MB.
            {screenshotSelected && (
              <span className="ml-1 font-semibold text-[#315b3c]">
                Screenshot attached.
              </span>
            )}
          </span>
        </label>
      )}

      <div className="mt-auto pt-2">
        <button
          type="submit"
          disabled={isAnySubmitting}
          className={supportButtonClass}
        >
          {isSubmitting
            ? t('help.submitting')
            : t('help.submit')}
        </button>
      </div>
    </form>
  );
}
