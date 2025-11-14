import { Access, User } from '../types/payload';

type UserWithRoles = User & {
  roles?: string[];
  id?: string | number;
};

// Check if user has admin role
const isAdmin = ({ req: { user } }: { req: { user?: UserWithRoles } }): boolean => {
  return user?.roles?.includes('admin') || false;
};

// Check if user is admin or the owner of the document
const isAdminOrSelf: Access = ({ req: { user } }: { req: { user?: UserWithRoles } }) => {
  if (user) {
    if (user.roles?.includes('admin')) {
      return true;
    }

    // For user documents, check if the user is the owner
    if (user.id) {
      return {
        id: {
          equals: user.id,
        },
      };
    }
  }

  // Reject everyone else
  return false;
};

// Check if user has editor or admin role
const isEditorOrAdmin = ({ req: { user } }: { req: { user?: UserWithRoles } }): boolean => {
  return user?.roles?.some((role: string) => ['admin', 'editor'].includes(role)) || false;
};

// Check if user is author, editor, or admin
const isAuthorOrAbove = ({ req: { user } }: { req: { user?: UserWithRoles } }): boolean => {
  return user?.roles?.some((role: string) => ['admin', 'editor', 'author'].includes(role)) || false;
};

export {
  isAdmin,
  isAdminOrSelf,
  isEditorOrAdmin,
  isAuthorOrAbove,
};
