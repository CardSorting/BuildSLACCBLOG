import { CollectionConfig, PayloadRequest, User } from '../../types/payload';
import { isAdmin, isAdminOrSelf } from '../access';

export const Users: CollectionConfig = {
  slug: 'users',
  auth: {
    forgotPassword: {
      generateEmailHTML: ({ req: _req, token, user: _user }: { req: PayloadRequest; token: string; user: User }) => {
        const resetPasswordURL = `${process.env.NEXT_PUBLIC_SERVER_URL}/reset-password?token=${token}`;
        return `
          <div>
            <h2>Reset Your Password</h2>
            <p>Click the link below to reset your password:</p>
            <a href="${resetPasswordURL}">Reset Password</a>
          </div>
        `;
      },
    },
  },
  access: {
    // Only admins can create users
    create: isAdmin,
    // Only admins and the user themselves can read their own data
    read: isAdminOrSelf,
    // Only admins and the user themselves can update their own data
    update: isAdminOrSelf,
    // Only admins can delete users
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      defaultValue: ['user'],
      options: [
        {
          label: 'Admin',
          value: 'admin',
        },
        {
          label: 'Editor',
          value: 'editor',
        },
        {
          label: 'Author',
          value: 'author',
        },
        {
          label: 'User',
          value: 'user',
        },
      ],
      access: {
        // Only admins can update the roles field
        update: isAdmin,
      },
    },
    {
      name: 'bio',
      type: 'textarea',
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
  ],
  timestamps: true,
};

export default Users;
