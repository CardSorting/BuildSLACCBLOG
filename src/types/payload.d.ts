// Extended Payload types for our blog application
export type {
  CollectionConfig,
  Field,
  Access,
  User,
  PayloadRequest,
} from 'payload/types';

export type { Config as PayloadConfig } from 'payload/config';

export { buildConfig } from 'payload/config';

// Custom types for our application
export interface UserWithRoles extends User {
  roles?: string[];
  id?: string | number;
}

export interface BlogField extends Field {
  name: string;
  type: string;
  required?: boolean;
  defaultValue?: unknown;
  admin?: Record<string, unknown>;
  relationTo?: string;
  hasMany?: boolean;
}
