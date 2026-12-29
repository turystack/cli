import { Button, Modal } from '@turystack/react-ui'
import { useTranslations } from 'use-intl'

import {
  USER_ACCOUNT_SECTION_ICONS,
  USER_ACCOUNT_SECTIONS,
} from '@/features/account/components/user-account-settings/user-account-settings.constants.js'
import type {
  UserAccountSettingsProps,
  UserAccountSettingsRailButtonProps,
} from '@/features/account/components/user-account-settings/user-account-settings.types.js'

function UserAccountSettingsRailButton({
  icon,
  label,
  onSelect,
  section,
  selected,
}: UserAccountSettingsRailButtonProps) {
  function handleClick() {
    onSelect(section)
  }

  return (
    <Button
      block
      current={selected ? 'page' : undefined}
      leftSection={icon}
      onClick={handleClick}
      size="sm"
      variant="ghost"
    >
      {label}
    </Button>
  )
}

/**
 * The person's own settings, over the page they were on: a tall modal with a
 * rail of the sections the app holds — the profile, the preferences, and
// turystack:if company
 * where the audience has them, the security and the sessions — then, in a
 * group of their own, the sections the app manages for the session, its
 * organization's first. The open one is marked, and a bordered header names
 * it and says what it holds. The content of each section is the
 * app's: the pieces of this package or of the app, fed its own reads and
 * writes.
// turystack:else
 * where the audience has them, the security and the sessions. The open one
 * is marked, and a bordered header names it and says what it holds. The
 * content of each section is the app's: the pieces of this package, fed its
 * own reads and writes.
// turystack:end
 *
 * ```tsx
 * <UserAccountSettings
// turystack:if company
 *   management={{ label: 'Organization', sections: [{ id: 'organization', … }] }}
// turystack:end
 *   onOpenChange={setOpen}
 *   onSectionChange={setSection}
 *   open={open}
 *   section={section}
 *   sections={{ profile: <UserDetailsCard … />, sessions: <UserSessionList … /> }}
 * />
 * ```
 */
export function UserAccountSettings({
  // turystack:if company
  management,
  // turystack:end
  onOpenChange,
  onSectionChange,
  open,
  section,
  sections,
}: UserAccountSettingsProps) {
  const t = useTranslations('iam.account')
  const own = USER_ACCOUNT_SECTIONS.filter(
    (candidate) => sections[candidate] !== undefined,
  ).map((candidate) => {
    const Icon = USER_ACCOUNT_SECTION_ICONS[candidate]

    return {
      content: sections[candidate],
      description: t(`${candidate}.description`),
      icon: <Icon size={16} />,
      id: candidate,
      label: t(`${candidate}.label`),
    }
  })
  // turystack:if company
  const managed = management?.sections ?? []
  const current =
    [
      ...own,
      ...managed,
    ].find((candidate) => candidate.id === section) ?? own[0] ?? managed[0]
  // turystack:else
  const current = own.find((candidate) => candidate.id === section) ?? own[0]
  // turystack:end

  return (
    <Modal
      height="tall"
      onChange={onOpenChange}
      open={open}
      size="2xl"
    >
      <Modal.Rail title={t('title')}>
        <Modal.Rail.Group label={t('group')}>
          {own.map((candidate) => (
            <UserAccountSettingsRailButton
              icon={candidate.icon}
              key={candidate.id}
              label={candidate.label}
              onSelect={onSectionChange}
              section={candidate.id}
              selected={candidate.id === current?.id}
            />
          ))}
        </Modal.Rail.Group>
        {/* turystack:if company */}
        {management && managed.length > 0 ? (
          <Modal.Rail.Group label={management.label}>
            {managed.map((candidate) => (
              <UserAccountSettingsRailButton
                icon={candidate.icon}
                key={candidate.id}
                label={candidate.label}
                onSelect={onSectionChange}
                section={candidate.id}
                selected={candidate.id === current?.id}
              />
            ))}
          </Modal.Rail.Group>
        ) : null}
        {/* turystack:end */}
      </Modal.Rail>
      {current ? (
        <>
          <Modal.Header
            bordered
            closable
          >
            <Modal.Header.Title>{current.label}</Modal.Header.Title>
            <Modal.Header.Description>
              {current.description}
            </Modal.Header.Description>
          </Modal.Header>
          <Modal.Body>{current.content}</Modal.Body>
        </>
      ) : null}
    </Modal>
  )
}
