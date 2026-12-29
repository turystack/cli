import { Card, Flex } from '@turystack/react-ui'

import type { UserPreferencesCardProps } from '@/features/account/components/user-preferences-card/user-preferences-card.types.js'
import { UserTimeZoneSetting } from '@/features/account/components/user-time-zone-setting/user-time-zone-setting.js'

/**
 * The person's preferences: the language — where the repository has more
 * than one, the app's own field — and the zone their dates are shown in.
 * Both apply at once; there is no save. The section's header already names
 * it.
 */
export function UserPreferencesCard({
  audience,
  language,
  onUpdateProfile,
  profile,
}: UserPreferencesCardProps) {
  return (
    <Card>
      <Card.Content>
        <Flex
          align="stretch"
          direction="column"
          gap="lg"
        >
          {language}
          <UserTimeZoneSetting
            audience={audience}
            onUpdateProfile={onUpdateProfile}
            value={profile.user.time_zone}
          />
        </Flex>
      </Card.Content>
    </Card>
  )
}
