begin;
create or replace function public.increment_article_reaction(p_article_id uuid, p_kind text)
returns table (likes_count integer, dislikes_count integer, shares_count integer, views_count integer)
language sql security invoker set search_path=public as $$
update public.articles a set
 likes_count=greatest(0,a.likes_count+case p_kind when 'like' then 1 when 'unlike' then -1 else 0 end),
 dislikes_count=greatest(0,a.dislikes_count+case p_kind when 'dislike' then 1 when 'undislike' then -1 else 0 end),
 shares_count=a.shares_count+case when p_kind='share' then 1 else 0 end,
 views_count=a.views_count+case when p_kind='view' then 1 else 0 end
where a.id=p_article_id and a.status='published' and a.published_at<=now()
 and p_kind in ('like','unlike','dislike','undislike','view','share')
returning a.likes_count,a.dislikes_count,a.shares_count,a.views_count;
$$;
revoke execute on function public.increment_article_reaction(uuid,text) from public,anon,authenticated;
grant execute on function public.increment_article_reaction(uuid,text) to service_role;
commit;
