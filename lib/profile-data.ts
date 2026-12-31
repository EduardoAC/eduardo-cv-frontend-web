import type { Strength } from '@/components/ProfilePage';
import {
  getFrontendProfileLatest,
  type FrontendProfileVersion,
} from '@/app/frontend-profile/data';
import { backendProfile } from '@/app/backend-profile/data';
import { softwareArchitectProfile } from '@/app/software-architect-profile/data';

export interface ProfileConfig {
  title: string;
  description: string;
  openGraphImage: string;
  introduction: string[];
  strengths: Strength[];
  linkedInUrl?: string;
}

export interface ProfileData {
  frontend: ProfileConfig;
  backend: ProfileConfig;
  'software-architect': ProfileConfig;
}

const DEFAULT_LINKEDIN_URL = 'https://www.linkedin.com/in/eacardenes';
const latestFrontendProfile = getFrontendProfileLatest();

function mapFrontendVersionToProfileConfig(version: FrontendProfileVersion): ProfileConfig {
  return {
    title: version.title,
    description: version.description,
    openGraphImage: version.openGraphImage,
    introduction: version.introduction,
    strengths: version.strengths,
    linkedInUrl: DEFAULT_LINKEDIN_URL,
  };
}

export const profileData: ProfileData = {
  frontend: mapFrontendVersionToProfileConfig(latestFrontendProfile),
  backend: backendProfile,
  'software-architect': softwareArchitectProfile,
};

export function getProfileData(role: keyof ProfileData): ProfileConfig {
  return profileData[role];
}
