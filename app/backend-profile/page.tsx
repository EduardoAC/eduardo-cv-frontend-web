import ProfilePage, { generateMetadata as generateProfileMetadata } from '@/components/ProfilePage';
import { getProfileData } from '@/lib/profile-data';

export const metadata = generateProfileMetadata({ ...getProfileData('backend'), role: 'backend' }, '/backend-profile');

export default function BackendProfilePage() {
  const profileData = getProfileData('backend');
  
  return (
    <ProfilePage
      role="backend"
      title={profileData.title}
      description={profileData.description}
      openGraphImage={profileData.openGraphImage}
      introduction={profileData.introduction}
      strengths={profileData.strengths}
      linkedInUrl={profileData.linkedInUrl}
    />
  );
}
