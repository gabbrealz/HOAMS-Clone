
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listAllProperties,
  createProperty,
  updateProperty,
  deleteProperty,
  PROPERTY_ERROR_CODES,
} from "#features/properties";

const PAGE_SIZE = 10;

export function usePropertiesAdmin() {
  const [properties, setProperties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [editingProperty, setEditingProperty] = useState(null);
  const [deletingProperty, setDeletingProperty] = useState(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadProperties = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const data = await listAllProperties();
      setProperties(data);
    } catch (error) {
      console.error("Failed to load properties:", error);
      setErrorMessage("Unable to load properties. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProperties();
  }, [loadProperties]);

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const filteredProperties = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return properties;

    return properties.filter((property) =>
      [
        property.address,
        property.ownerName,
        property.ownerEmail,
        property.occupancyStatusLabel,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [properties, search]);

  const totalPages = Math.ceil(filteredProperties.length / PAGE_SIZE);

  const paginatedData = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;

    return filteredProperties.slice(start, start + PAGE_SIZE);
  }, [filteredProperties, page]);

  const saveProperty = async (values) => {
    setIsSaving(true);
    setErrorMessage("");

    try {
      if (editingProperty) {
        await updateProperty(editingProperty.id, values);
      } else {
        await createProperty(values);
      }

      setEditingProperty(null);
      await loadProperties();

      return true;
    } catch (error) {
      console.error("Failed to save property:", error);
      setErrorMessage(
        "Unable to save property. Please check the information and try again."
      );

      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const removeProperty = async (id) => {
    setIsDeleting(true);
    setErrorMessage("");

    try {
      await deleteProperty(id);

      setDeletingProperty(null);
      await loadProperties();

      return true;
    } catch (error) {
      console.error("Failed to delete property:", error);

      const errorCode =
        error?.code ??
        error?.data?.code ??
        error?.body?.code;

      if (errorCode === PROPERTY_ERROR_CODES.CONFLICT) {
        setErrorMessage(
          "This property cannot be deleted because it still has an owner, residents, or a pending application. Remove the associated records first."
        );
      } else {
        setErrorMessage(
          "Unable to delete property. Please try again."
        );
      }

      return false;
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    properties,
    isLoading,
    errorMessage,

    search,
    handleSearchChange,

    page,
    setPage,
    totalPages,
    paginatedData,

    editingProperty,
    setEditingProperty,
    deletingProperty,
    setDeletingProperty,

    saveProperty,
    removeProperty,

    isSaving,
    isDeleting,
  };
}
