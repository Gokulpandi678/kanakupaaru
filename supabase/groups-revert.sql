-- Removes the groups feature. PERMANENTLY DELETES all groups, invites, shared
-- expenses and settlements. Your own accounts, entries and people are not touched.

begin;

drop table if exists public.group_account_links, public.group_shares, public.group_settlements, public.group_expenses,
  public.group_invites, public.group_members, public.groups cascade;

drop function if exists
  public.is_group_member(bigint),
  public.is_group_owner(bigint),
  public.was_group_member(bigint),
  public.group_involved_expense(bigint),
  public.group_enter(bigint),
  public.group_balance(bigint),
  public.group_check_editable(bigint, bigint),
  public.create_group(text, text, text, text[]),
  public.add_group_member(bigint, text),
  public.create_invite(bigint),
  public.revoke_invite(bigint),
  public.preview_invite(text),
  public.join_group(text, bigint, text),
  public.unlink_member(bigint),
  public.remove_member(bigint),
  public.save_group_expense(bigint, bigint, bigint, bigint, text, date, text, jsonb),
  public.delete_group_expense(bigint),
  public.settle_group(bigint, bigint, bigint, bigint),
  public.answer_settlement(bigint, boolean),
  public.rename_group(bigint, text, text),
  public.rename_member(bigint, text);

commit;

notify pgrst, 'reload schema';
