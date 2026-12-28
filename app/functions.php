<?php
declare(strict_types=1);
function e(?string $value): string { return htmlspecialchars($value ?? '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function csrf_token(): string { if (empty($_SESSION['_csrf'])) $_SESSION['_csrf'] = bin2hex(random_bytes(32)); return $_SESSION['_csrf']; }
function verify_csrf(): void { $token = $_POST['_csrf'] ?? ''; if (!is_string($token) || !hash_equals($_SESSION['_csrf'] ?? '', $token)) { http_response_code(419); exit('Sesi formulir tidak valid. Muat ulang halaman.'); } }
function flash(string $type, string $message): void { $_SESSION['_flash'] = ['type'=>$type,'message'=>$message]; }
function take_flash(): ?array { $f = $_SESSION['_flash'] ?? null; unset($_SESSION['_flash']); return $f; }
function current_user(): ?array { return $_SESSION['user'] ?? null; }
function require_login(): void { if (!current_user()) { header('Location: index.php?page=login'); exit; } }
function has_role(string ...$roles): bool { return in_array($_SESSION['user']['role'] ?? '', $roles, true); }
function require_role(string ...$roles): void { require_login(); if (!has_role(...$roles)) { http_response_code(403); exit('Akses ditolak.'); } }
function audit(PDO $pdo, string $action, ?string $entity=null, ?int $entityId=null, ?string $details=null): void { $q=$pdo->prepare('INSERT INTO audit_logs(user_id,action,entity,entity_id,details,ip_address) VALUES(?,?,?,?,?,?)'); $q->execute([current_user()['id'] ?? null,$action,$entity,$entityId,$details,$_SERVER['REMOTE_ADDR'] ?? '']); }
function rupiah(float|string $n): string { return 'Rp ' . number_format((float)$n,0,',','.'); }
function redirect(string $url): never { header('Location: '.$url); exit; }
