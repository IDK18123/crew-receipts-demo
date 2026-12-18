import React from 'react';
import { Screen, Title, Body } from '../src/components/ui';
import { ProfileForm, fromProfile } from '../src/components/ProfileForm';
import { useSession } from '../src/state/session';

export default function Onboarding() {
  const { profile, updateProfile } = useSession();
  return (
    <Screen edges={['top', 'bottom']}>
      <Title sub="One-time setup. This goes on every receipt you send.">Welcome</Title>
      <ProfileForm
        initial={fromProfile(profile)}
        submitLabel="Save and start"
        onSubmit={async (v) => { await updateProfile({ ...v, onboarded: true }); }}
      />
      <Body dim style={{ fontSize: 13 }}>You can change your job or vehicle any time from the Profile tab.</Body>
    </Screen>
  );
}
