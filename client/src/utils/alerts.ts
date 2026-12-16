import Swal from "sweetalert2";

const baseOptions = {
  allowOutsideClick: true,
  allowEscapeKey: true,
  backdrop: true,
  heightAuto: false,
};

export const showSuccessAlert = (message: string) =>
  Swal.fire({
    ...baseOptions,
    icon: "success",
    title: "Success",
    text: message,
    showConfirmButton: false,
    timer: 4000,
    timerProgressBar: true,
    customClass: {
      popup: "swal2-popup--rounded",
      title: "swal2-title--serif",
    },
  });

// Blocks interaction with a spinner until closeLoadingAlert() is called.
// Pair with closeLoadingAlert() in a finally block so it never gets stuck open.
export const showLoadingAlert = (message: string) =>
  Swal.fire({
    ...baseOptions,
    title: message,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    customClass: {
      popup: "swal2-popup--rounded",
      title: "swal2-title--serif",
    },
    didOpen: () => Swal.showLoading(),
  });

export const closeLoadingAlert = () => Swal.close();

export const showErrorAlert = (message: string) =>
  Swal.fire({
    ...baseOptions,
    icon: "error",
    title: "Error",
    text: message,
    confirmButtonText: "OK",
    buttonsStyling: false,
    customClass: {
      confirmButton: "swal2-confirm swal2-confirm--gray",
      popup: "swal2-popup--rounded",
      title: "swal2-title--serif",
    },
  });

export default {
  showSuccessAlert,
  showLoadingAlert,
  closeLoadingAlert,
  showErrorAlert,
};
