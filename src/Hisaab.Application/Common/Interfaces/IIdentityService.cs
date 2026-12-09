using Hisaab.Application.Common.Models;
using Hisaab.Application.Features.Auth.DTOs;

namespace Hisaab.Application.Common.Interfaces;

public interface IIdentityService
{
    Task<Result<AuthResponseDto>> RegisterAsync(
        string email,
        string password,
        string fullName,
        string? deviceInfo,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<Result<AuthResponseDto>> LoginAsync(
        string email,
        string password,
        bool rememberMe = true,
        string? deviceInfo = null,
        string? ipAddress = null,
        CancellationToken cancellationToken = default);

    Task<Result<AuthResponseDto>> RefreshTokenAsync(
        string rawRefreshToken,
        string? deviceInfo,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<Result> LogoutAsync(
        string rawRefreshToken,
        CancellationToken cancellationToken = default);

    Task<Result> RevokeAllSessionsAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<Result<UserProfileDto>> GetProfileAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<Result<UserProfileDto>> UpdateProfileAsync(
        Guid userId,
        string fullName,
        string? avatarUrl,
        string timezone,
        string locale,
        CancellationToken cancellationToken = default);

    Task<Result<bool>> GetIncomePrivacyAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<Result<bool>> UpdateIncomePrivacyAsync(
        Guid userId,
        bool hideIncomeAmounts,
        CancellationToken cancellationToken = default);

    Task<Result> ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken = default);

    Task<Result> DeleteAccountAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<Result<AuthResponseDto>> ExternalLoginAsync(
        string email,
        string fullName,
        string? avatarUrl,
        string? deviceInfo,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<Result<OtpResultDto>> SendOtpAsync(
        string identifier,
        CancellationToken cancellationToken = default);

    Task<Result<AuthResponseDto>> VerifyOtpAsync(
        string identifier,
        string code,
        string? deviceInfo,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<Result<ForgotPasswordResultDto>> ForgotPasswordAsync(
        string email,
        CancellationToken cancellationToken = default);

    Task<Result<string>> ResetPasswordAsync(
        string email,
        string token,
        string newPassword,
        CancellationToken cancellationToken = default);
}

public record OtpResultDto(string Identifier, bool SentViaEmail, string? CodeHint, string Message);
public record ForgotPasswordResultDto(string Email, bool SentViaEmail, string? ResetLink, string Message);

