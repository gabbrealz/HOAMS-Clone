import { useState, useEffect, useMemo } from "react";
import { listUsers, updateRole, updateUser, deleteUser } from "../services/users-api.js";
import { getErrorMessage } from "#services/errors";
import { useToast } from "#contexts/ToastContext";
import { getFullName } from "#utils/person";
import { usePagination } from "#hooks/use-pagination";
import { useRowSelection } from "#hooks/use-row-selection";

const matchesSearch = (user, q) =>
  [getFullName(user), user.email, user.phone].some((v) => v?.toLowerCase().includes(q));

export function useUsersAdmin() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [search, setSearch] = useState("");
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [updatingRoleId, setUpdatingRoleId] = useState(null);

  const [editingResident, setEditingResident] = useState(null);
  const [deletingResident, setDeletingResident] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function fetchUsers() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        const list = await listUsers();
        if (ignore) return;

        // Deleting a user only deactivates the account (it stays in the API),
        // so inactive accounts are treated as deleted here.
        setUsers(list.filter((user) => user.status !== "inactive"));
      } catch (err) {
        if (ignore) return;
        console.error("Failed to fetch users:", err);
        const fallback = "Couldn't load users.";
        setErrorMessage(getErrorMessage(err, fallback));
        toast.error(err, { fallback });
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    fetchUsers();
    return () => {
      ignore = true;
    };
  }, [toast]);

  // The API has no search parameter, so searching happens here.
  const residents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? users.filter((user) => matchesSearch(user, q)) : users;
  }, [users, search]);

  const { page, setPage, totalPages, paginatedData } = usePagination(residents);
  const { selected, setSelected, allSelected, toggleAll, toggleOne } = useRowSelection(paginatedData);

  const updateRoles = async (residentId, newRoles) => {
    try {
      setUpdatingRoleId(residentId);
      const updatedUser = await updateRole(residentId, newRoles);

      setUsers((prev) =>
        prev.map((user) =>
          user.id === residentId ? { ...user, roles: updatedUser.roles } : user
        )
      );
      setEditingRoleId(null);
    } catch (err) {
      console.error("Failed to update user roles:", err);
      toast.error(err, { fallback: "Couldn't update the roles. Try again." });
    } finally {
      setUpdatingRoleId(null);
    }
  };

  // Rejects when the API refuses the change, so EditUserModal can show the
  // field errors and stay open.
  const updateResident = async ({ id, ...profile }) => {
    const updated = await updateUser(id, profile);

    setUsers((prev) =>
      prev.map((user) => (user.id === updated.id ? { ...user, ...updated } : user))
    );
    setEditingResident(null);
  };

  const deleteResident = async (residentId) => {
    setIsDeleting(true);
    try {
      await deleteUser(residentId);

      setUsers((prev) => prev.filter((user) => user.id !== residentId));
      setSelected((prev) => prev.filter((id) => id !== residentId));
      setDeletingResident(null);
    } catch (err) {
      console.error("Failed to delete user:", err);
      toast.error(err, { fallback: "Couldn't delete the account. Try again." });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
    setSelected([]);
  };

  return {
    residents,
    isLoading,
    errorMessage,
    search,
    handleSearchChange,
    page,
    setPage,
    totalPages,
    paginatedData,
    selected,
    allSelected,
    toggleAll,
    toggleOne,
    editingRoleId,
    setEditingRoleId,
    updatingRoleId,
    updateRoles,
    editingResident,
    setEditingResident,
    updateResident,
    deletingResident,
    setDeletingResident,
    deleteResident,
    isDeleting,
  };
}
